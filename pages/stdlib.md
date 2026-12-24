# Standard Library (`stdlib/`)

The `stdlib/` directory stages 16 standard library packages:

- **Codecs & Serialization:** `base64`, `bytes`, `css`, `csv`, `html`, `json`, `serialization`, `xml`, `yaml`
- **OS, I/O & Networking:** `io` (`file.jbo`, `stream.jbo`, `log.jbo`, `buffer.jbo`, `record-file.jbo`), `signals`, `unix`, `net`, `socket`, `http`, `tls`

Each package has a `jbo.package.json` manifest validated with `jbo validate`.
