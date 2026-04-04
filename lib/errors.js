/* Exceptions */

export class DisposedError extends Error {
    constructor () {
        super("Resource is disposed");
    }
}

export class CannotDisposeError extends Error {
    constructor () {
        super("Disposer cannot be disposed");
    }
}

export class InUseError extends Error {
    constructor () {
        super("Resource is already in use");
    }
}
