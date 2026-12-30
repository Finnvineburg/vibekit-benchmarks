# VibeKit benchmarks

Reproduce 134 controlled cases across numeric precision, CSV parsing, XML text preservation, token counts and image encoding. Inputs, recorded outputs, charts and exact settings are included. All examples are synthetic.

## Run locally

Use Node 22.23.4 or later, Python 3.9+ as python3 and Ruby with JSON and CSV on PATH. The reference versions are recorded in results.json. Recent Ruby installations may require the csv gem. From the repository root run:

~~~sh
npm ci
npm run measure
npm test
~~~

The measurement writes local.json and leaves results.json untouched. The tests compare every recorded cell and output. Run npm test directly to measure and compare in one step. Codec, runtime or library versions can change results. Inspect the failing case and the version fields before drawing conclusions.

## Read the results

- [JSON number precision in JavaScript, Python and Ruby](https://runvibekit.com/research/json-number-precision/) · 24 cases
- [XML pretty printing and whitespace in mixed content](https://runvibekit.com/research/xml-whitespace/) · 20 cases
- [CSV parsing tests across JavaScript, Python and Ruby](https://runvibekit.com/research/csv-import/) · 24 cases
- [Token counts across four encodings and 12 languages](https://runvibekit.com/research/tokenizer-comparison/) · 48 cases
- [SVG, PNG, WebP and AVIF icon sizes compared](https://runvibekit.com/research/svg-png-webp/) · 18 cases

### JSON number precision in JavaScript, Python and Ruby

Parse each input and serialize it compactly using the default number types in Node, Python and Ruby, then repeat using lossless-json in Node. Decode both texts with Python Decimal and compare values. Count collisions, rounding and underflow once per case. Exclude sign loss on zero and changes in spelling from the chart.

This tests the emitted decimal text. It cannot detect every in-memory approximation. Exact means numeric tokens survived, ignoring whitespace. Spelling includes changes such as 1.00 becoming 1. A collision means fewer distinct numeric values survived.

### XML pretty printing and whitespace in mixed content

Insert a newline between adjacent tags, call Python minidom.toprettyxml, or run ElementTree.indent with two spaces. Parse each result with ElementTree and concatenate all itertext() values in document order. Compare with the same extraction from the untouched input.

Whitespace in element-only content may be unimportant to your application. This comparison counts every change, including indentation. It does not validate schemas, compare attributes or render a web page.

### CSV parsing tests across JavaScript, Python and Ruby

Use LF record separators, comma delimiters and double quotes. Compare each matrix with the expected strings, including the header. Disable numeric conversion in Papa Parse, preserve line endings in Python and convert Ruby nil fields to empty strings. Also split on LF and comma as a baseline.

These are valid inputs under the stated dialect. We did not test malformed files, speed, encoding detection or how spreadsheet software infers types. Empty and missing are equivalent only under this normalization.

### Token counts across four encodings and 12 languages

Encode each literal string independently with gpt-tokenizer. Count token IDs, then sum the 48 lengths. The final 24 samples pair one short instruction across 12 languages with the same text inside a compact JSON object. No model calls are made.

The encodings are proxies for tokenization only. GPT-4o uses o200k_base and GPT-3.5 Turbo uses cl100k_base. These counts omit chat framing and tools. They measure this corpus only and do not estimate price, quality or typical language differences.

### SVG, PNG, WebP and AVIF icon sizes compared

Optimize the original SVG with multipass SVGO and gzip level 9. Independently rasterize the original with Sharp at 64, 256 and 1024 px. Encode PNG at compression 9, lossless WebP, WebP quality 85 and AVIF quality 65 at effort 4. Count file bytes. Decode the four rasters and average absolute RGB channel differences after compositing over white on a 0 to 255 scale.

Quality settings are not equivalent across formats. Pixel error is not a perceptual score. SVG byte counts repeat at each width. The optimized vector has no pixel score. Results omit HTTP headers, caching, photographic content and display density. LL means lossless.

The versioned data and charts are linked from each report. Use the issue tracker here to request corrections or report browser tool issues with synthetic inputs only.

## License

Code is available under [MIT](LICENSE). Original data and charts use [CC BY 4.0](DATA-LICENSE.md). Third-party dependencies retain their licenses.

[VibeKit developer tools](https://runvibekit.com/) · [Agent skills](https://github.com/Finnvineburg/vibekit-skills)
