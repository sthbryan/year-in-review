package github

import (
	"bytes"
	"fmt"
	"os/exec"
	"strings"
	"sync"
	"time"
)

// GH ejecuta la CLI gh y devuelve stdout; el stderr va al error.
func GH(args ...string) (string, error) {
	cmd := exec.Command("gh", args...)
	var out, errb bytes.Buffer
	cmd.Stdout, cmd.Stderr = &out, &errb
	if err := cmd.Run(); err != nil {
		msg := strings.TrimSpace(errb.String())
		if msg == "" {
			msg = err.Error()
		}
		return "", fmt.Errorf("%s", msg)
	}
	return out.String(), nil
}

// CurrentUser devuelve el login de la sesión gh actual.
func CurrentUser() (string, error) {
	out, err := GH("api", "user", "--jq", ".login")
	if err != nil {
		return "", err
	}
	return strings.TrimSpace(out), nil
}

// retryAPI reintenta límites de tasa (espera ~65 s), 5xx y timeouts.
func retryAPI(f func() (string, error)) (string, error) {
	var err error
	for i := 0; i < 6; i++ {
		var s string
		s, err = f()
		if err == nil {
			return s, nil
		}
		msg := strings.ToLower(err.Error())
		switch {
		case strings.Contains(msg, "rate limit"):
			time.Sleep(65 * time.Second)
		case strings.Contains(msg, "http 5") || strings.Contains(msg, "timeout"):
			time.Sleep(time.Duration(2*(i+1)) * time.Second)
		default:
			return "", err
		}
	}
	return "", err
}

// graphql: vars van como campos tipados (-F); "null" se envía como null.
func graphql(query string, vars map[string]string) (string, error) {
	args := []string{"api", "graphql", "-f", "query=" + query}
	for k, v := range vars {
		args = append(args, "-F", k+"="+v)
	}
	return retryAPI(func() (string, error) { return GH(args...) })
}

// parallel corre fn(0..n-1) con workers a la vez y avisa cada paso terminado.
func parallel(n, workers int, fn func(i int) error, onDone func(i, done int)) error {
	sem := make(chan struct{}, workers)
	var wg sync.WaitGroup
	var mu sync.Mutex
	var firstErr error
	finished := 0
	for i := 0; i < n; i++ {
		wg.Add(1)
		sem <- struct{}{}
		go func(i int) {
			defer wg.Done()
			defer func() { <-sem }()
			err := fn(i)
			mu.Lock()
			if err != nil && firstErr == nil {
				firstErr = err
			}
			finished++
			d := finished
			mu.Unlock()
			if onDone != nil {
				onDone(i, d)
			}
		}(i)
	}
	wg.Wait()
	return firstErr
}
