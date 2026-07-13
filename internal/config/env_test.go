package config

import (
	"os"
	"path"
	"strings"
	"testing"
)

func TestLoadEnv_InvalidTarget(t *testing.T) {
	var pStruct *struct{}
	tests := []struct {
		name string
		out  any
	}{
		{"nil          ", nil},
		{"non-pointer  ", struct{}{}},
		{"nil *struct  ", (*struct{})(nil)},
		{"*non-struct  ", new(int)},
		{"**struct     ", &pStruct},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if err := LoadEnv("TEST_", tt.out); err == nil {
				t.Errorf("LoadEnv() error = nil, want an error")
			} else if !strings.Contains(err.Error(), "*struct expected") {
				t.Errorf("LoadEnv() error = %q, want it to mention '*struct expected'", err)
			}
		})
	}
}

func TestLoadEnv_Scalars(t *testing.T) {
	type target struct {
		Str     string  `env:"STR"`
		Bool    bool    `env:"BOOL"`
		Int     int     `env:"INT"`
		Int8    int8    `env:"INT8"`
		Int16   int16   `env:"INT16"`
		Int32   int32   `env:"INT32"`
		Int64   int64   `env:"INT64"`
		Uint    uint    `env:"UINT"`
		Uint8   uint8   `env:"UINT8"`
		Uint16  uint16  `env:"UINT16"`
		Uint32  uint32  `env:"UINT32"`
		Uint64  uint64  `env:"UINT64"`
		Float32 float32 `env:"FLOAT32"`
		Float64 float64 `env:"FLOAT64"`
	}
	t.Setenv("TEST_SCALARS_STR", "Skywalker")
	t.Setenv("TEST_SCALARS_BOOL", "true")
	t.Setenv("TEST_SCALARS_INT", "-42")
	t.Setenv("TEST_SCALARS_INT8", "-128")
	t.Setenv("TEST_SCALARS_INT16", "-32768")
	t.Setenv("TEST_SCALARS_INT32", "-2147483648")
	t.Setenv("TEST_SCALARS_INT64", "-9223372036854775808")
	t.Setenv("TEST_SCALARS_UINT", "42")
	t.Setenv("TEST_SCALARS_UINT8", "255")
	t.Setenv("TEST_SCALARS_UINT16", "65535")
	t.Setenv("TEST_SCALARS_UINT32", "4294967295")
	t.Setenv("TEST_SCALARS_UINT64", "18446744073709551615")
	t.Setenv("TEST_SCALARS_FLOAT32", "3.14")
	t.Setenv("TEST_SCALARS_FLOAT64", "-2.718281828")

	var got target
	if err := LoadEnv("TEST_SCALARS_", &got); err != nil {
		t.Fatalf("LoadEnv() error = %v, want nil", err)
	}
	want := target{
		Str:     "Skywalker",
		Bool:    true,
		Int:     -42,
		Int8:    -128,
		Int16:   -32768,
		Int32:   -2147483648,
		Int64:   -9223372036854775808,
		Uint:    42,
		Uint8:   255,
		Uint16:  65535,
		Uint32:  4294967295,
		Uint64:  18446744073709551615,
		Float32: 3.14,
		Float64: -2.718281828,
	}
	if got != want {
		t.Errorf("LoadEnv() result = %+v, want %+v", got, want)
	}
}

func TestLoadEnv_Pointers(t *testing.T) {
	type target struct {
		StrNil    *string `env:"STR_NIL"`
		StrPreset *string `env:"STR_PRESET"`
		Int       *int    `env:"INT"`
	}
	t.Setenv("TEST_PTR_STR_NIL", "phantom")
	t.Setenv("TEST_PTR_STR_PRESET", "menace")
	t.Setenv("TEST_PTR_INT", "17")

	preset := "old value"
	got := target{StrPreset: &preset}
	if err := LoadEnv("TEST_PTR_", &got); err != nil {
		t.Fatalf("LoadEnv() error = %v, want nil", err)
	}
	if got.StrNil == nil || *got.StrNil != "phantom" {
		t.Errorf("LoadEnv() StrNil = %v, want 'phantom'", got.StrNil)
	}
	if got.StrPreset == nil || *got.StrPreset != "menace" {
		t.Errorf("LoadEnv() StrPreset = %v, want 'menace'", got.StrPreset)
	}
	if got.Int == nil || *got.Int != 17 {
		t.Errorf("LoadEnv() Int = %v, want 17", got.Int)
	}
}

func TestLoadEnv_NestedStruct(t *testing.T) {
	type inner struct {
		Host string `env:"HOST"`
		Port int    `env:"PORT"`
	}
	type target struct {
		Name    string `env:"NAME"`
		SMTP    inner  `env:"SMTP"`
		Ignored inner  // No env tag: must not be visited
	}
	t.Setenv("TEST_NESTED_NAME", "server")
	t.Setenv("TEST_NESTED_SMTP_HOST", "mail.example.com")
	t.Setenv("TEST_NESTED_SMTP_PORT", "587")
	t.Setenv("TEST_NESTED_IGNORED_HOST", "should.not.appear")

	var got target
	if err := LoadEnv("TEST_NESTED_", &got); err != nil {
		t.Fatalf("LoadEnv() error = %v, want nil", err)
	}
	if got.Name != "server" {
		t.Errorf("LoadEnv() Name = %q, want 'server'", got.Name)
	}
	if got.SMTP.Host != "mail.example.com" || got.SMTP.Port != 587 {
		t.Errorf("LoadEnv() SMTP = %+v, want {mail.example.com 587}", got.SMTP)
	}
	if got.Ignored.Host != "" {
		t.Errorf("LoadEnv() Ignored.Host = %q, want empty", got.Ignored.Host)
	}
}

func TestLoadEnv_UntaggedAndUnsetVars(t *testing.T) {
	type target struct {
		Tagged   string `env:"TAGGED"`
		Untagged string
		Unset    string `env:"UNSET"`
		Empty    string `env:"EMPTY"`
	}
	t.Setenv("TEST_SKIP_TAGGED", "yes")
	t.Setenv("TEST_SKIP_UNTAGGED", "must be ignored")
	// An empty variable counts as unset and must not overwrite the current value
	t.Setenv("TEST_SKIP_EMPTY", "")

	got := target{Untagged: "initial", Unset: "keep me", Empty: "keep me too"}
	if err := LoadEnv("TEST_SKIP_", &got); err != nil {
		t.Fatalf("LoadEnv() error = %v, want nil", err)
	}
	want := target{Tagged: "yes", Untagged: "initial", Unset: "keep me", Empty: "keep me too"}
	if got != want {
		t.Errorf("LoadEnv() result = %+v, want %+v", got, want)
	}
}

func TestLoadEnv_ParseErrors(t *testing.T) {
	type boolTarget struct {
		V bool `env:"V"`
	}
	type intTarget struct {
		V int8 `env:"V"`
	}
	type uintTarget struct {
		V uint `env:"V"`
	}
	type floatTarget struct {
		V float64 `env:"V"`
	}
	tests := []struct {
		name  string
		out   any
		value string
	}{
		{"bad bool     ", &boolTarget{}, "not-a-bool"},
		{"bad int      ", &intTarget{}, "foo"},
		{"int overflow ", &intTarget{}, "128"},
		{"negative uint", &uintTarget{}, "-5"},
		{"bad float    ", &floatTarget{}, "1.2.3"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Setenv("TEST_PARSE_V", tt.value)
			if err := LoadEnv("TEST_PARSE_", tt.out); err == nil {
				t.Errorf("LoadEnv() error = nil, want an error")
			} else if !strings.Contains(err.Error(), `failed to set value of "V" from $TEST_PARSE_V`) {
				t.Errorf("LoadEnv() error = %q, want it to mention the property and variable", err)
			}
		})
	}
}

func TestLoadEnv_UnsupportedType(t *testing.T) {
	type target struct {
		V []string `env:"V"`
	}
	t.Setenv("TEST_UNSUP_V", "a,b,c")
	if err := LoadEnv("TEST_UNSUP_", &target{}); err == nil {
		t.Errorf("LoadEnv() error = nil, want an error")
	} else if !strings.Contains(err.Error(), "cannot convert string into []string") {
		t.Errorf("LoadEnv() error = %q, want it to mention the unsupported type", err)
	}
}

func TestLoadEnv_UnwritableProperty(t *testing.T) {
	type target struct {
		hidden string `env:"HIDDEN"` //nolint:unused
	}
	if err := LoadEnv("TEST_UNWRITABLE_", &target{}); err == nil {
		t.Errorf("LoadEnv() error = nil, want an error")
	} else if !strings.Contains(err.Error(), `property "TEST_UNWRITABLE_HIDDEN" isn't writable`) {
		t.Errorf("LoadEnv() error = %q, want it to mention the unwritable property", err)
	}
}

func TestLoadEnv_FromFile(t *testing.T) {
	type target struct {
		Secret string `env:"SECRET"`
		Num    int    `env:"NUM"`
	}
	dir := t.TempDir()
	secretFile := path.Join(dir, "secret")
	if err := os.WriteFile(secretFile, []byte("  s3cr3t-value\n\t\n"), 0600); err != nil {
		t.Fatal(err)
	}
	numFile := path.Join(dir, "num")
	if err := os.WriteFile(numFile, []byte("123\n"), 0600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("TEST_FILE_SECRET_FILE", secretFile)
	t.Setenv("TEST_FILE_NUM_FILE", numFile)

	var got target
	if err := LoadEnv("TEST_FILE_", &got); err != nil {
		t.Fatalf("LoadEnv() error = %v, want nil", err)
	}
	// The value must have its surrounding whitespace trimmed
	if got.Secret != "s3cr3t-value" {
		t.Errorf("LoadEnv() Secret = %q, want 's3cr3t-value'", got.Secret)
	}
	if got.Num != 123 {
		t.Errorf("LoadEnv() Num = %d, want 123", got.Num)
	}
}

func TestLoadEnv_VarTakesPrecedenceOverFile(t *testing.T) {
	type target struct {
		Secret string `env:"SECRET"`
	}
	fn := path.Join(t.TempDir(), "secret")
	if err := os.WriteFile(fn, []byte("from-file"), 0600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("TEST_PRECEDENCE_SECRET", "from-var")
	t.Setenv("TEST_PRECEDENCE_SECRET_FILE", fn)

	var got target
	if err := LoadEnv("TEST_PRECEDENCE_", &got); err != nil {
		t.Fatalf("LoadEnv() error = %v, want nil", err)
	}
	if got.Secret != "from-var" {
		t.Errorf("LoadEnv() Secret = %q, want 'from-var'", got.Secret)
	}
}

func TestLoadEnv_FileErrors(t *testing.T) {
	type target struct {
		V int `env:"V"`
	}
	dir := t.TempDir()
	badNumFile := path.Join(dir, "bad-num")
	if err := os.WriteFile(badNumFile, []byte("not-a-number"), 0600); err != nil {
		t.Fatal(err)
	}
	tests := []struct {
		name    string
		file    string
		wantErr string
	}{
		{"nonexistent file", path.Join(dir, "missing"), "no such file or directory"},
		{"directory       ", dir, "is a directory"},
		{"bad content     ", badNumFile, "invalid syntax"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Setenv("TEST_FILE_ERR_V_FILE", tt.file)
			if err := LoadEnv("TEST_FILE_ERR_", &target{}); err == nil {
				t.Errorf("LoadEnv() error = nil, want an error")
			} else if !strings.Contains(err.Error(), tt.wantErr) {
				t.Errorf("LoadEnv() error = %q, want it to contain %q", err, tt.wantErr)
			}
		})
	}
}
