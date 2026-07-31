package util

import (
	"github.com/yuin/goldmark"
	gmast "github.com/yuin/goldmark/ast"
	"github.com/yuin/goldmark/parser"
	"github.com/yuin/goldmark/renderer"
	"github.com/yuin/goldmark/text"
	gmutil "github.com/yuin/goldmark/util"
)

// SpoilerClass is the CSS class assigned to the container element of a rendered spoiler block
const SpoilerClass = "comentario-spoiler"

// SpoilerBodyClass is the CSS class assigned to the content element of a rendered spoiler block
const SpoilerBodyClass = "comentario-spoiler-body"

// spoilerParserPriority is the priority of the spoiler block parser. It must be higher (= a lower number) than the one
// of the standard blockquote parser (800), which would otherwise swallow the '>' of the '>!' marker
const spoilerParserPriority = 799

// spoilerRendererPriority is the priority of the spoiler node renderer
const spoilerRendererPriority = 500

// ----------------------------------------------------------------------------------------------------------------------

// KindSpoiler is a NodeKind of the SpoilerBlock node
var KindSpoiler = gmast.NewNodeKind("Spoiler")

// SpoilerBlock is a block node representing a spoiler: a piece of content that is initially hidden from the reader
type SpoilerBlock struct {
	gmast.BaseBlock
}

// Dump implements Node.Dump
func (n *SpoilerBlock) Dump(source []byte, level int) {
	gmast.DumpHelper(n, source, level, nil, nil)
}

// Kind implements Node.Kind
func (n *SpoilerBlock) Kind() gmast.NodeKind {
	return KindSpoiler
}

// NewSpoilerBlock returns a new SpoilerBlock node
func NewSpoilerBlock() *SpoilerBlock {
	return &SpoilerBlock{}
}

// ----------------------------------------------------------------------------------------------------------------------

// spoilerParser is a parser.BlockParser that parses spoiler blocks, whose lines are prefixed with a '>!' marker, for
// example:
//
//	>! This is a spoiler
//	>! This is a spoiler line 2
type spoilerParser struct{}

// NewSpoilerParser returns a new BlockParser that parses spoiler blocks
func NewSpoilerParser() parser.BlockParser {
	return &spoilerParser{}
}

// process checks whether the current line starts with a spoiler marker and, if so, consumes it
func (p *spoilerParser) process(reader text.Reader) bool {
	// The line must start with a '>!' marker, indented by no more than 3 spaces
	line, _ := reader.PeekLine()
	w, pos := gmutil.IndentWidth(line, reader.LineOffset())
	if w > 3 || pos+1 >= len(line) || line[pos] != '>' || line[pos+1] != '!' {
		return false
	}

	// Consume the marker
	pos += 2
	reader.Advance(pos)

	// Consume a single whitespace char following the marker, if any
	if pos < len(line) && (line[pos] == ' ' || line[pos] == '\t') {
		padding := 0
		if line[pos] == '\t' {
			padding = gmutil.TabWidth(reader.LineOffset()) - 1
		}
		reader.AdvanceAndSetPadding(1, padding)
	}
	return true
}

func (p *spoilerParser) Trigger() []byte {
	return []byte{'>'}
}

func (p *spoilerParser) Open(_ gmast.Node, reader text.Reader, _ parser.Context) (gmast.Node, parser.State) {
	if p.process(reader) {
		return NewSpoilerBlock(), parser.HasChildren
	}
	return nil, parser.NoChildren
}

func (p *spoilerParser) Continue(_ gmast.Node, reader text.Reader, _ parser.Context) parser.State {
	if p.process(reader) {
		return parser.Continue | parser.HasChildren
	}
	return parser.Close
}

func (p *spoilerParser) Close(_ gmast.Node, _ text.Reader, _ parser.Context) {
	// Nothing to do
}

func (p *spoilerParser) CanInterruptParagraph() bool {
	return true
}

func (p *spoilerParser) CanAcceptIndentedLine() bool {
	return false
}

// ----------------------------------------------------------------------------------------------------------------------

// spoilerHTMLRenderer is a renderer.NodeRenderer implementation that renders SpoilerBlock nodes
type spoilerHTMLRenderer struct{}

// NewSpoilerHTMLRenderer returns a new NodeRenderer that renders SpoilerBlock nodes
func NewSpoilerHTMLRenderer() renderer.NodeRenderer {
	return &spoilerHTMLRenderer{}
}

// RegisterFuncs implements renderer.NodeRenderer.RegisterFuncs
func (r *spoilerHTMLRenderer) RegisterFuncs(reg renderer.NodeRendererFuncRegisterer) {
	reg.Register(KindSpoiler, r.renderSpoiler)
}

func (r *spoilerHTMLRenderer) renderSpoiler(w gmutil.BufWriter, _ []byte, _ gmast.Node, entering bool) (gmast.WalkStatus, error) {
	if entering {
		_, _ = w.WriteString(
			// Outer spoiler container
			`<div class="` + SpoilerClass + "\">\n" +
				// Spoiler body
				`<div class="` + SpoilerBodyClass + "\">\n")
	} else {
		_, _ = w.WriteString("</div>\n</div>\n")
	}
	return gmast.WalkContinue, nil
}

// ----------------------------------------------------------------------------------------------------------------------

// spoiler is a goldmark extension adding support for the '>!'-prefixed spoiler blocks
type spoiler struct{}

// Spoiler is a goldmark extension that allows to hide a piece of content behind a spoiler, using lines prefixed with
// a '>!' marker, for example:
//
//	>! This is a spoiler
//	>! This is a spoiler line 2
var Spoiler goldmark.Extender = &spoiler{}

// Extend implements goldmark.Extender
func (e *spoiler) Extend(m goldmark.Markdown) {
	m.Parser().AddOptions(parser.WithBlockParsers(gmutil.Prioritized(NewSpoilerParser(), spoilerParserPriority)))
	m.Renderer().AddOptions(renderer.WithNodeRenderers(gmutil.Prioritized(NewSpoilerHTMLRenderer(), spoilerRendererPriority)))
}
