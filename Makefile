.PHONY: build check new

build:  ## regenerate THEMES.md, the README table and the Anki file
	@python3 tools/casebook.py build

check:  ## validate pages and fail if generated files are stale
	@python3 tools/casebook.py check

new:    ## make new CASE=github-2018-split-brain
	@python3 tools/casebook.py new $(CASE)
