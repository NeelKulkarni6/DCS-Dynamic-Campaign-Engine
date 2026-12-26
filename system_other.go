//go:build !windows

// Mac and Linux: enough to run and test the program there.
package main

import (
	"errors"
	"fmt"
	"os/exec"
	"runtime"
)

func message(s string)        { fmt.Println(s) }
func knownSavedGames() string { return "" }
func dcsExe() string          { return "" }
func runDCS() error           { return errors.New("DCS runs on Windows only") }

func open(what string) error {
	if runtime.GOOS == "darwin" {
		return exec.Command("open", what).Start()
	}
	return exec.Command("xdg-open", what).Start()
}

func openFolder(dir string) { open(dir) }

func openWindow(url string) {
	if open(url) != nil {
		fmt.Println("Open this address in your browser:", url)
	}
}
