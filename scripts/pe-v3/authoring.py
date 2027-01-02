def T(name, call, value):
    return (name, call, repr(value))


def TX(name, call, expr):
    return (name, call, expr)


def out(*lines):
    return ''.join(f'{line}\n' for line in lines)


def run(**kwargs):
    parts = [f'{key}={value!r}' for key, value in kwargs.items()]
    return '_studio.run(' + ', '.join(parts) + ')'
