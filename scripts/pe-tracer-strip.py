# -*- coding: utf-8 -*-
import ast
import io
import sys

_HAS_BODY = (
    ast.Module,
    ast.FunctionDef,
    ast.AsyncFunctionDef,
    ast.ClassDef,
)


def drop_docstrings(tree):
    for node in ast.walk(tree):
        if not isinstance(node, _HAS_BODY):
            continue
        body = node.body
        if (
            body
            and isinstance(body[0], ast.Expr)
            and isinstance(body[0].value, ast.Constant)
            and isinstance(body[0].value.value, str)
        ):
            node.body = body[1:] or [ast.Pass()]
    return tree


def main(argv):
    if len(argv) != 2:
        sys.stderr.write("dùng: pe-tracer-strip.py <file.py>\n")
        return 2
    with io.open(argv[1], encoding="utf-8") as fh:
        source = fh.read()
    tree = drop_docstrings(ast.parse(source))
    stripped = ast.unparse(tree)
    compile(stripped, "pe_tracer_stripped.py", "exec")
    out = io.open(sys.stdout.fileno(), "w", encoding="utf-8", newline="\n", closefd=False)
    out.write(stripped)
    out.flush()
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
