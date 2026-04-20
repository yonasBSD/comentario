package config

import (
	"fmt"
	"os"
	"reflect"
	"strconv"
	"strings"
)

// envProcessor is a helper for dealing with configuration coming from the environment
type envProcessor struct {
	countSet int // Number of values successfully set during the last invocation of LoadEnv()
}

// LoadEnv loads values available in the environment, into the given *struct
func LoadEnv(prefix string, out any) error {
	return new(envProcessor).load(prefix, out)
}

// load recursively scans the passed (pointer to the) structure and fills in members, either from appropriately named
// environment variables or from files whose name defined as environment variables
func (ep *envProcessor) load(prefix string, out any) error {
	// Sanity check: a *struct is expected
	vpOut := reflect.ValueOf(out)
	if vpOut.Kind() != reflect.Ptr || vpOut.IsNil() || vpOut.Elem().Kind() != reflect.Struct {
		return fmt.Errorf("*struct expected, %T was given", out)
	}

	// Recursively fill the struct vpOut points to
	ep.countSet = 0
	if err := ep.loadVal(prefix, vpOut.Elem()); err != nil {
		return err
	}

	// Succeeded
	logger.Debugf("Read %d values from the environment", ep.countSet)
	return nil
}

// loadVal is a scan routine that recursively processes the passed value
func (ep *envProcessor) loadVal(prefix string, vOut reflect.Value) error {
	// Iterate over struct's fields
	for prop, v := range vOut.Fields() {
		// Look up only properties providing an "env" tag
		envName := prop.Tag.Get("env")
		if envName == "" {
			continue
		}

		// Determine the fully-qualified var name
		envName = prefix + envName

		// If it's a nested struct, dive into it
		if v.Kind() == reflect.Struct {
			logger.Debugf("Diving into substruct %q using $%s_*", prop.Name, envName)
			if err := ep.loadVal(envName+"_", v); err != nil {
				return err
			}
			continue
		}

		// It's supposedly a scalar property: it must be writable
		if !v.CanSet() {
			return fmt.Errorf("property %q isn't writable", envName)
		}

		// If there's an environment variable by that name, use that
		if s := os.Getenv(envName); s != "" {
			logger.Debugf("Setting value of %q from $%s", prop.Name, envName)
			if err := ep.setString(v, s); err != nil {
				return fmt.Errorf("failed to set value of %q from $%s: %w", prop.Name, envName, err)
			}
			continue
		}

		// Check if there's a file available for that value
		envName += "_FILE"
		if fn := os.Getenv(envName); fn != "" {
			if err := ep.setFromFile(v, fn); err != nil {
				return fmt.Errorf("failed to set value of %q from file %q: %w", prop.Name, fn, err)
			}
			continue
		}
	}

	// Succeeded
	return nil
}

// setString sets the given reflect.Value to the given string
func (ep *envProcessor) setString(v reflect.Value, s string) error {
	// Check and convert the value, if possible
	t := v.Type()
	switch t.Kind() {
	// String
	case reflect.String:
		v.SetString(s)
	// Bool
	case reflect.Bool:
		if b, err := strconv.ParseBool(s); err != nil {
			return err
		} else {
			v.SetBool(b)
		}
	// Int*
	case reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64:
		if i, err := strconv.ParseInt(s, 10, t.Bits()); err != nil {
			return err
		} else {
			v.SetInt(i)
		}
	// Uint*
	case reflect.Uint, reflect.Uint8, reflect.Uint16, reflect.Uint32, reflect.Uint64:
		if i, err := strconv.ParseUint(s, 10, t.Bits()); err != nil {
			return err
		} else {
			v.SetUint(i)
		}
	// Float*
	case reflect.Float32, reflect.Float64:
		if f, err := strconv.ParseFloat(s, t.Bits()); err != nil {
			return err
		} else {
			v.SetFloat(f)
		}
	// Ptr
	case reflect.Ptr:
		// If it's a nil pointer, allocate a zero value first
		if v.IsNil() {
			v.Set(reflect.New(t.Elem()))
		}
		// Dereference and retry
		return ep.setString(v.Elem(), s)
	default:
		return fmt.Errorf("cannot convert string into %s", t)
	}
	ep.countSet++
	return nil
}

// setFromFile sets the given reflect.Value to the content of the given file
func (ep *envProcessor) setFromFile(v reflect.Value, filename string) error {
	// Check file exists and is a file
	if fi, err := os.Stat(filename); os.IsNotExist(err) {
		return err
	} else if fi.IsDir() {
		return fmt.Errorf("%q is a directory", filename)
	}

	// Read in the file content
	if s, err := os.ReadFile(filename); err != nil {
		return err
	} else {
		logger.Debugf("Read value from file %q", filename)

		// Trim all whitespace and update the value
		return ep.setString(v, strings.TrimSpace(string(s)))
	}
}
