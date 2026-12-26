PORT ?= 8321
.PHONY: serve build check test new new-lab
.DEFAULT_GOAL := serve

serve:    ## open the casebook at http://localhost:8321
	@python3 tools/casebook.py serve $(PORT)

build:    ## regenerate THEMES.md, the README table and the Anki file
	@python3 tools/casebook.py build

check:    ## validate all content and fail if generated files are stale
	@python3 tools/casebook.py check

test:     ## run the test suite
	@python3 -m unittest discover -s tests

new:      ## make new CASE=github-2018-split-brain
	@python3 tools/casebook.py new $(CASE)

new-lab:  ## make new-lab CASE=discord-trillions-of-messages
	@python3 tools/casebook.py new-lab $(CASE)
