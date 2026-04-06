/* Sinks */

import { Disposable }       from "./disposables.js";
import { InUseError }       from "./errors.js";

const inspect = Symbol.for("nodejs.util.inspect.custom");

export class Sink {
    #isComplete = false;
    #next;
    #error;
    #complete;

    static NOOP = () => {};

    static #unhandledError (err) {
        /* Throw in a Promise to ensure this is treated as unhandled */
        Promise.reject(err);
    }

    static #fake = new Set([this.NOOP, this.#unhandledError]);

    constructor (next, error, complete) {
        this.#next =        next ?? klass.NOOP;
        this.#error =       error ?? klass.#unhandledError;
        this.#complete =    complete ?? klass.NOOP;
    }


    _callbacks () {
        return ["next", "error", "complete"]
            .filter(o => !this.constructor.#fake.has(this[`#${o}`]))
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
            return new this(ops);

        return new this(ops.next, ops.error, ops.complete);
    }

    static console (msg) {
        return new this(
            v => console.log("NEXT %s: %o", v),
            e => console.log("ERROR %s: %s", e),
            () => console.log("COMPLETE %s"));
    }

    /** Construct a new Sink which filters notifications down to this one.
     * @arg ops { next?, error?, complete? }
     */
    wrap (ops) {
        return new this(
            ops.next        ?? this.#next,
            ops.error       ?? this.#error,
            ops.complete    ?? this.#complete);
    }

    next (value) {
        if (this.#isComplete) {
            console.warn("Value after sink complete: %s", value);
            return;
        }
        this.#next(value);
    }

    error (err) {
        if (this.#isComplete) 
            return;
        this.#error(err);
    }

    complete () {
        if (this.#isComplete)
            return;
        this.#isComplete = true;
        this.#complete();
    }
}
        
