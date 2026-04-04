/* Sinks */

import { Disposable }       from "./disposables.js";
import { InUseError }       from "./errors.js";

const inspect = Symbol.for("nodejs.util.inspect.custom");

export class Sink {
    #complete = false;
    #ops;

    constructor (ops) {
        this.#ops = ops;
    }

    _callbacks () {
        return ["next", "error", "complete"]
            .filter(o => o in this.#ops)
            .join(",");
    }

    toString () {
        return `Sink[${this._callbacks()}]`;
    }

    [inspect] (depth, options, inspect) {
        const head = options.stylize("Sink", "special");
        if (depth < 0) return head;
        return `${head}[${this._callbacks()}]`;
    }

    static of (ops) {
        if (ops instanceof this)
            return ops;

        if (ops instanceof Function)
            ops = { next: ops };

        return new this(ops);
    }

    static wrap (inner, ops) {
        inner = this.of(inner);

        if (ops instanceof Function)
            ops = { next: ops };

        console.log("WRAP: %o %o", inner, ops);

        return new this({
            next:       ops.next ?? (v => inner.next(v)),
            error:      ops.error ?? (e => inner.error(e)),
            complete:   ops.complete ?? (() => inner.complete()),
        });
    }

    next (value) {
        if (this.#complete) {
            console.warn("Value after sink complete: %s", value);
            return;
        }
        if (!this.#ops.next)
            console.warn("Nowhere for value to go: %s", value);
        this.#ops.next?.(value);
    }

    error (err) {
        if (this.#complete) {
            console.warn("Error after sink complete: %s", err);
            return;
        }
        if (!this.#ops.error) {
            console.warn("Throwing unhandled sequence error: %s", err);
            throw err;
        }
        this.#ops.error(err);
    }

    complete () {
        if (this.#complete)
            return;
        this.#complete = true;
        this.#ops.complete?.();
    }
}
        
