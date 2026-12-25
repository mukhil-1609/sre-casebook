LAB := bin/lab
PORTS := 9101 9102 9103 9104
.PHONY: up down break rollback canary fix-linear fix-budget observe growth
.DEFAULT_GOAL := observe

$(LAB): main.go go.mod
	go build -o $@ .

up: $(LAB)          ## start four edge locations with a known-good rule
	@$(MAKE) -s down
	@mkdir -p .run
	@for p in $(PORTS); do \
	  GOMAXPROCS=1 $(LAB) edge -addr 127.0.0.1:$$p >.run/$$p.log 2>&1 & echo $$! >.run/$$p.pid; \
	done; sleep 1
	@$(LAB) push -rule rules/safe.json

down:               ## stop the edges this lab started
	@for f in .run/*.pid; do [ -f "$$f" ] && kill $$(cat $$f) 2>/dev/null; rm -f "$$f"; done; true

break: $(LAB)       ## push the bad rule everywhere at once
	@$(LAB) push -rule rules/bad.json

rollback: $(LAB)    ## kill switch: restore the known-good rule everywhere
	@$(LAB) push -rule rules/safe.json

canary: $(LAB)      ## push the bad rule to one edge and let the health gate decide
	@$(LAB) canary -rule rules/bad.json

fix-linear: $(LAB)  ## same pattern, linear-time engine, released through the canary
	@$(LAB) canary -rule rules/fixed-linear.json

fix-budget: $(LAB)  ## same pattern and engine, 10 ms limit per match, through the canary
	@$(LAB) canary -rule rules/fixed-budget.json

observe: $(LAB)     ## send normal traffic for 5 seconds and show what users see
	@$(LAB) observe -for 5s

growth:             ## measure match time against input length
	@go test -v -count=1 -run 'TestGrowth|TestEnginesAgree' .
