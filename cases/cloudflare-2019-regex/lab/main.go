// A tiny model of a global edge network with a WAF.
//
//	lab edge -addr 127.0.0.1:9101     one edge location
//	lab push -rule rules/bad.json     push a rule to every location at once
//	lab canary -rule rules/bad.json   push to one location, watch it, then decide
//	lab observe -for 5s               send normal traffic and report what users see
package main

import (
	"bytes"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"net/http"
	"os"
	"regexp"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/dlclark/regexp2"
)

var edges = []string{"127.0.0.1:9101", "127.0.0.1:9102", "127.0.0.1:9103", "127.0.0.1:9104"}

// Ordinary traffic: a JSON body of about 600 characters with no "=" in it.
var body = strings.Repeat(`{"id": 7, "note": "deliver after six"} `, 15)

const (
	ratePerEdge   = 20              // requests per second sent to each edge
	clientTimeout = 1 * time.Second // after this a user has given up
	maxInFlight   = 32              // an edge sheds load beyond this
)

// Rule is what the control plane distributes.
type Rule struct {
	ID       string `json:"id"`
	Pattern  string `json:"pattern"`
	Engine   string `json:"engine"`    // "backtracking" or "linear"
	BudgetMS int    `json:"budget_ms"` // time limit per match, backtracking only; 0 means none
}

type matcher func(string) (bool, error)

func (r Rule) compile() (matcher, error) {
	switch r.Engine {
	case "linear":
		re, err := regexp.Compile(r.Pattern)
		if err != nil {
			return nil, err
		}
		return func(s string) (bool, error) { return re.MatchString(s), nil }, nil
	case "backtracking":
		re, err := regexp2.Compile(r.Pattern, regexp2.None)
		if err != nil {
			return nil, err
		}
		if r.BudgetMS > 0 {
			// regexp2 checks its clock only every 100 ms by default, so without this
			// line a 10 ms budget would really be about 100 ms.
			regexp2.SetTimeoutCheckPeriod(time.Millisecond)
			re.MatchTimeout = time.Duration(r.BudgetMS) * time.Millisecond
		}
		return re.MatchString, nil
	}
	return nil, fmt.Errorf("unknown engine %q", r.Engine)
}

func edge(addr string) error {
	var active atomic.Pointer[matcher]
	slots := make(chan struct{}, maxInFlight)
	mux := http.NewServeMux()

	mux.HandleFunc("POST /rule", func(w http.ResponseWriter, r *http.Request) {
		var rule Rule
		if err := json.NewDecoder(r.Body).Decode(&rule); err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		m, err := rule.compile()
		if err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		active.Store(&m)
	})

	mux.HandleFunc("POST /", func(w http.ResponseWriter, r *http.Request) {
		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
		default:
			http.Error(w, "overloaded", http.StatusServiceUnavailable)
			return
		}
		b, err := io.ReadAll(io.LimitReader(r.Body, 64<<10))
		if err != nil {
			return
		}
		if m := active.Load(); m != nil {
			// Simulate mode, as in 2019: the result is ignored, the cost is not.
			// A match that exceeds its budget returns an error, and we fail open.
			_, _ = (*m)(string(b))
		}
		fmt.Fprintln(w, "ok")
	})
	return http.ListenAndServe(addr, mux)
}

func readRule(path string) ([]byte, error) {
	b, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	var r Rule
	if err := json.Unmarshal(b, &r); err != nil {
		return nil, fmt.Errorf("%s: %w", path, err)
	}
	fmt.Printf("rule %s (engine: %s, budget: %d ms)\n", r.ID, r.Engine, r.BudgetMS)
	return b, nil
}

func push(rule []byte, targets []string) error {
	client := &http.Client{Timeout: 30 * time.Second}
	for _, e := range targets {
		resp, err := client.Post("http://"+e+"/rule", "application/json", bytes.NewReader(rule))
		if err != nil {
			return fmt.Errorf("%w (is the lab up? run `make up`)", err)
		}
		msg, _ := io.ReadAll(resp.Body)
		resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			return fmt.Errorf("%s rejected the rule: %s", e, msg)
		}
		fmt.Println("  pushed to", e)
	}
	return nil
}

type stats struct {
	ok, total int
	p50, p99  time.Duration
}

func (s stats) okPercent() float64 { return 100 * float64(s.ok) / float64(max(s.total, 1)) }

func drive(target string, d time.Duration) stats {
	client := &http.Client{Timeout: clientTimeout}
	var mu sync.Mutex
	var wg sync.WaitGroup
	var took []time.Duration
	ok := 0
	tick := time.NewTicker(time.Second / ratePerEdge)
	defer tick.Stop()
	for end := time.Now().Add(d); time.Now().Before(end); <-tick.C {
		wg.Add(1)
		go func() {
			defer wg.Done()
			start := time.Now()
			resp, err := client.Post("http://"+target+"/", "application/json", strings.NewReader(body))
			good := err == nil && resp.StatusCode == http.StatusOK
			if err == nil {
				_, _ = io.Copy(io.Discard, resp.Body)
				resp.Body.Close()
			}
			mu.Lock()
			defer mu.Unlock()
			took = append(took, time.Since(start))
			if good {
				ok++
			}
		}()
	}
	wg.Wait()
	sort.Slice(took, func(i, j int) bool { return took[i] < took[j] })
	at := func(q float64) time.Duration { return took[int(q*float64(len(took)-1))] }
	return stats{ok, len(took), at(0.50), at(0.99)}
}

func observe(targets []string, d time.Duration) []stats {
	out := make([]stats, len(targets))
	var wg sync.WaitGroup
	for i, e := range targets {
		wg.Add(1)
		go func() { defer wg.Done(); out[i] = drive(e, d) }()
	}
	wg.Wait()
	fmt.Printf("%-16s %9s %9s %9s\n", "edge", "success", "p50", "p99")
	for i, s := range out {
		fmt.Printf("%-16s %8.1f%% %9s %9s\n", targets[i], s.okPercent(),
			s.p50.Round(100*time.Microsecond), s.p99.Round(100*time.Microsecond))
	}
	return out
}

// waitHealthy waits until an edge answers quickly again. After a rollback, matches that
// are already running still use its CPU, and a canary on a sick edge proves nothing.
func waitHealthy(target string, limit time.Duration) error {
	client := &http.Client{Timeout: clientTimeout}
	for deadline, good := time.Now().Add(limit), 0; time.Now().Before(deadline); time.Sleep(50 * time.Millisecond) {
		start := time.Now()
		resp, err := client.Post("http://"+target+"/", "application/json", strings.NewReader(body))
		if err != nil {
			good = 0
			continue
		}
		resp.Body.Close()
		if resp.StatusCode != http.StatusOK || time.Since(start) > 50*time.Millisecond {
			good = 0
		} else if good++; good == 10 {
			return nil
		}
	}
	return fmt.Errorf("%s is not healthy: run `make rollback` before releasing anything", target)
}

func canary(rulePath, safePath string, d time.Duration) error {
	rule, err := readRule(rulePath)
	if err != nil {
		return err
	}
	fmt.Println("checking that the canary edge is healthy first...")
	if err := waitHealthy(edges[0], 15*time.Second); err != nil {
		return err
	}
	if err := push(rule, edges[:1]); err != nil {
		return err
	}
	fmt.Println("watching the canary...")
	// Gate on what users see. The rule is "correct", so a rule test would pass.
	if s := observe(edges[:1], d)[0]; s.okPercent() < 99 || s.p99 > 250*time.Millisecond {
		fmt.Println("\ncanary FAILED: rolling back, the other edges never saw this rule")
		safe, err := readRule(safePath)
		if err != nil {
			return err
		}
		return push(safe, edges[:1])
	}
	fmt.Println("\ncanary passed: pushing everywhere")
	return push(rule, edges[1:])
}

func run() error {
	if len(os.Args) < 2 {
		return fmt.Errorf("usage: lab edge|push|canary|observe [flags]")
	}
	fs := flag.NewFlagSet(os.Args[1], flag.ExitOnError)
	addr := fs.String("addr", edges[0], "listen address")
	rule := fs.String("rule", "", "rule file")
	safe := fs.String("safe", "rules/safe.json", "rule to restore if the canary fails")
	dur := fs.Duration("for", 5*time.Second, "how long to send traffic")
	_ = fs.Parse(os.Args[2:])

	switch os.Args[1] {
	case "edge":
		return edge(*addr)
	case "push":
		b, err := readRule(*rule)
		if err != nil {
			return err
		}
		return push(b, edges)
	case "canary":
		return canary(*rule, *safe, *dur)
	case "observe":
		observe(edges, *dur)
		return nil
	}
	return fmt.Errorf("unknown command %q", os.Args[1])
}

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, "error:", err)
		os.Exit(1)
	}
}
