# Local development

## Clippy

The workspace runs clippy in CI with `-D warnings`:

```bash
cargo clippy --workspace --all-targets -- -D warnings