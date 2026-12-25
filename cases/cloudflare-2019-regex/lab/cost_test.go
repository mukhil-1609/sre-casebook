package main

import (
	"encoding/json"
	"os"
	"strings"
	"testing"
	"time"
)

func load(t *testing.T, path string) matcher {
	t.Helper()
	b, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	var r Rule
	if err := json.Unmarshal(b, &r); err != nil {
		t.Fatal(err)
	}
	m, err := r.compile()
	if err != nil {
		t.Fatal(err)
	}
	return m
}

// TestGrowth prints how the cost of one match grows with the length of the input.
func TestGrowth(t *testing.T) {
	bad, linear := load(t, "rules/bad.json"), load(t, "rules/fixed-linear.json")
	unit := `{"id": 7, "note": "deliver after six"} `
	t.Logf("%6s %14s %14s", "chars", "backtracking", "linear")
	for _, n := range []int{100, 200, 400, 800, 1600} {
		s := strings.Repeat(unit, n/len(unit)+1)[:n]
		start := time.Now()
		_, _ = bad(s)
		slow := time.Since(start)
		start = time.Now()
		_, _ = linear(s)
		t.Logf("%6d %14s %14s", n, slow.Round(time.Microsecond), time.Since(start).Round(time.Microsecond))
	}
}

// Both engines must agree on the answer, or switching engine would change the rule.
func TestEnginesAgree(t *testing.T) {
	bad, linear := load(t, "rules/bad.json"), load(t, "rules/fixed-linear.json")
	for _, s := range []string{"", "x=x", "1=1", `{"a": "b=c"}`, "plain text", "true;+a=b", "7 no equals"} {
		a, err := bad(s)
		if err != nil {
			t.Fatal(err)
		}
		if b, _ := linear(s); a != b {
			t.Errorf("%q: backtracking %v, linear %v", s, a, b)
		}
	}
}
