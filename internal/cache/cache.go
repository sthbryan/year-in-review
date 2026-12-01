// Package cache guarda las lecturas de un año en disco y decide si siguen
// frescas. Política: año en curso 7 días, años anteriores 30 días.
package cache

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"yearinreview/internal/github"
)

// Version sube cuando cambia el formato de los datos en disco.
const Version = "v3"

const (
	TTLCcurrent = 7 * 24 * time.Hour
	TTLPast     = 30 * 24 * time.Hour
)

// TTL devuelve cuánto dura una lectura de year según la fecha actual.
func TTL(year int, now time.Time) time.Duration {
	if year >= now.Year() {
		return TTLCcurrent
	}
	return TTLPast
}

// Fresh indica si un archivo modificado en modTime sigue vigente para year.
func Fresh(year int, modTime, now time.Time) bool {
	return now.Sub(modTime) <= TTL(year, now)
}

// Path es la ruta del archivo de caché de un login/org/año.
func Path(login, org string, year int) string {
	dir, err := os.UserCacheDir()
	if err != nil {
		dir = os.TempDir()
	}
	return filepath.Join(dir, "year-in-review", fmt.Sprintf("%s-%s-%s-%d.json", Version, login, org, year))
}

// Read devuelve la Review cacheada si existe y está fresca.
func Read(path string, year int, now time.Time) (*github.Review, bool) {
	info, err := os.Stat(path)
	if err != nil || !Fresh(year, info.ModTime(), now) {
		return nil, false
	}
	b, err := os.ReadFile(path)
	if err != nil {
		return nil, false
	}
	var rv github.Review
	if json.Unmarshal(b, &rv) != nil {
		return nil, false
	}
	rv.LoadedAt = info.ModTime()
	return &rv, true
}

// Write persiste la Review; los errores de disco no son fatales.
func Write(path string, rv *github.Review) {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return
	}
	if b, err := json.Marshal(rv); err == nil {
		_ = os.WriteFile(path, b, 0o644)
	}
}
