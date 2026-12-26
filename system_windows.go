//go:build windows

// Everything that only exists on Windows: message box, registry, opening windows and programs.
package main

import (
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"unsafe"
)

func message(s string) {
	t, _ := syscall.UTF16PtrFromString(s)
	c, _ := syscall.UTF16PtrFromString(title)
	syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(t)), uintptr(unsafe.Pointer(c)), 0x40)
}

// one text value from the registry of the current user
func registry(root syscall.Handle, key, name string) string {
	var h syscall.Handle
	k, err := syscall.UTF16PtrFromString(key)
	if err != nil || syscall.RegOpenKeyEx(root, k, 0, syscall.KEY_READ, &h) != nil {
		return ""
	}
	defer syscall.RegCloseKey(h)
	n, _ := syscall.UTF16PtrFromString(name)
	var typ, size uint32
	if syscall.RegQueryValueEx(h, n, nil, &typ, nil, &size) != nil || size < 2 || size > 8192 || (typ != syscall.REG_SZ && typ != syscall.REG_EXPAND_SZ) {
		return ""
	}
	buf := make([]uint16, size/2+1)
	if syscall.RegQueryValueEx(h, n, nil, &typ, (*byte)(unsafe.Pointer(&buf[0])), &size) != nil {
		return ""
	}
	s := syscall.UTF16ToString(buf)
	for _, v := range []string{"USERPROFILE", "HOMEDRIVE", "HOMEPATH", "OneDrive"} {
		for _, q := range []string{v, strings.ToUpper(v)} {
			s = strings.ReplaceAll(s, "%"+q+"%", os.Getenv(v))
		}
	}
	return s
}

// Saved Games can be moved to another drive. Windows notes the place in the registry.
func knownSavedGames() string {
	d := registry(syscall.HKEY_CURRENT_USER, `Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders`, `{4C5C32FF-BB9D-43B0-B5B4-2D72E54EAAA4}`)
	if d != "" && isDir(d) {
		return d
	}
	return ""
}

func dcsExe() string {
	for _, k := range []string{`Software\Eagle Dynamics\DCS World`, `Software\Eagle Dynamics\DCS World OpenBeta`} {
		if d := registry(syscall.HKEY_CURRENT_USER, k, "Path"); d != "" {
			for _, e := range []string{`bin-mt\DCS.exe`, `bin\DCS.exe`, `bin\DCS_updater.exe`} {
				if _, err := os.Stat(filepath.Join(d, e)); err == nil {
					return filepath.Join(d, e)
				}
			}
		}
	}
	return ""
}

func runDCS() error {
	if e := dcsExe(); e != "" {
		c := exec.Command(e)
		c.Dir = filepath.Dir(e)
		return c.Start()
	}
	if registry(syscall.HKEY_CURRENT_USER, `Software\Valve\Steam`, "SteamPath") != "" { // the Steam version
		return open("steam://rungameid/223750")
	}
	return errors.New("DCS was not found")
}

func open(what string) error {
	return exec.Command("rundll32", "url.dll,FileProtocolHandler", what).Start()
}

func openFolder(dir string) { exec.Command("explorer", dir).Start() }

// The app in its own window without tabs. Edge is on every Windows 10 and 11. If it is missing, the normal browser opens.
func openWindow(url string) {
	for _, env := range []string{"ProgramFiles(x86)", "ProgramFiles", "LocalAppData"} {
		for _, e := range []string{`Microsoft\Edge\Application\msedge.exe`, `Google\Chrome\Application\chrome.exe`} {
			p := filepath.Join(os.Getenv(env), e)
			if _, err := os.Stat(p); err == nil && os.Getenv(env) != "" {
				if exec.Command(p, "--app="+url, "--start-maximized").Start() == nil {
					return
				}
			}
		}
	}
	if open(url) != nil {
		message("Open this address in your browser: " + url)
	}
}
