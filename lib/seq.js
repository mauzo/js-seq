/* Sequences */
/* A Seq is an async source of notifications. */

import { Disposable }   from "./disposables.js";
import { InUseError }   from "./errors.js";
import { Sink }         from "./sink.js";

export class Seq extends Disposable.Proxy {
    #connect;

    constructor (connect) {
        super(new Disposable.Single());
        this.#connect = connect;
    }

    connect (sink) {
        if (this._disposable.isSet)
            throw new InUseError();

        const d = this.#connect(Sink.wrap(sink, {
            complete:   () => {
                sink.complete();
                this.dispose();
            },
        }));
        this._disposable.set(d);
        return this;
    }

    static empty () {
        return new this(s => {
            s.complete();
            return Disposable.empty();
        });
    }

    static of (value) {
        return new this(s => {
            s.next(value);
            s.complete();
            return Disposable.empty();
        });
    }

    static error (err) {
        return new this(s => {
            s.error(err);
            s.complete();
            return Disposable.empty();
        });
    }

    static from (value) {
        if (value instanceof this)
            return value;

        if (Array.isArray(value)) {
            return new this(s => {
                value.forEach(v => s.next(v));
                s.complete();
                return Disposable.empty();
            });
        }

        if (value instanceof Promise) {
            return new this(s => {
                value.then(
                    v => { s.next(v); s.complete(); },
                    e => { s.error(e); s.complete(); });
                return Disposable.empty();
            });
        }
    }

    static timer (ms) {
        return new this(s => {
            const t = setTimeout(() => { s.next(null); s.complete(); }, ms);
            return () => clearTimeout(t);
        });
    }

    static interval (ms) {
        return new this(s => {
            let i = 0;
            const t = setInterval(() => s.next(i++), ms);
            return () => clearInterval(t);
        });
    }

    _operateCD (mkops) {
        return new this.constructor(sink => {
            const disp = new Disposable.Composite(this)
                .disposeOnEmpty(() => sink.complete());

            this.connect(Sink.wrap(sink, mkops(sink, disp)));
            return disp;
        });
    }

    flatMap (fn) {
        return this._operateCD((sink, disp) => ({
            next:       val => {
                const seq = fn(val);
                disp.add(seq);
                seq.connect({
                    next:       v => sink.next(v),
                    error:      e => sink.error(e),
                    complete:   () => disp.delete(seq),
                });
            },
            complete:   () => disp.delete(this),
        }));
    }

    _operate (mkops) {
        return new this.constructor(sink => 
            this.connect(Sink.wrap(sink, mkops(sink))));
    }

    map (fn) {
        return this._operate(sink => v => sink.next(fn(v)));
    }

    filter (pr) {
        return this._operate(s => v => { 
            if (pr(v)) sink.next(v);
        });
    }
    
    take (n) {
        let i = 0;
        return this._operate(sink => v => {
            sink.next(v); 
            if (++i == n) sink.complete();
        });
    }
}
                    

