/* Disposables */

import { v4 as uuidv4 } from "uuid";

import { CannotDisposeError, DisposedError, InUseError } from "./errors.js";

export class Disposable {
    #disposed = false;
    
    static undisposed = new Map();

    constructor () {
        const where = {};
        Error.captureStackTrace(where, this.constructor);
        this.constructor.undisposed.set(this, where.stack);
    }

    get isDisposed () { return this.#disposed; }

    static isDisposed (d) {
        return d instanceof this && d.#disposed;
    }

    dispose () {
        if (this.#disposed) return;
        this.#disposed = true;
        this.constructor.undisposed.delete(this);
        this._onDispose();
    }

    [Symbol.dispose] () { this.dispose(); }

    _throwIfDisposed () {
        if (this.#disposed)
            throw new DisposedError();
    }

    static canDisposeOrError (disposer) {
        if (Symbol.dispose in disposer)
            return;
        if (disposer instanceof Function)
            return;
        throw new CannotDisposeError();
    }

    static disposeOf (disposer) {
        if (Symbol.dispose in disposer) {
            disposer[Symbol.dispose]();
            return;
        }
        if (disposer instanceof Function) {
            disposer();
            return;
        }
        throw new CannotDisposeError();
    }

    static of (disposer) {
        Disposable.canDisposeOrError(disposer);

        const rv = new Disposable();
        rv._onDispose = () => Disposable.disposeOf(disposer);

        return rv;
    }

    static #Empty = class EmptyDisposable extends Disposable {
        constructor () {
            super();
            this.dispose();
        }

        _onDispose () { }
    };

    static #EMPTY = new this.#Empty();

    static empty () { 
        return this.#EMPTY;
    }
}

export class DisposableProxy extends Disposable {
    #disposable;

    constructor (d) {
        super();
        this.#disposable = d;
    }

    get _disposable () {
        return this.#disposable;
    }

    _onDispose () {
        this.#disposable.dispose();
    }
}
Disposable.Proxy = DisposableProxy;

export class SingleDisposable extends Disposable {
    #disposer = null;

    get isSet () {
        return this.#disposer != null;
    }

    set (d) {
        if (this.isSet)
            throw new InUseError();

        Disposable.canDisposeOrError(d);
        
        this.#disposer = d;
        if (Disposable.isDisposed(d))
            this.dispose()
        else if (this.isDisposed)
            Disposable.disposeOf(d);
    }

    _onDispose () {
        if (this.isSet)
            Disposable.disposeOf(this.#disposer);
    }
}
Disposable.Single = SingleDisposable;

export class CompositeDisposable extends Disposable {
    #disposables    = new Set();
    #onEmpty;

    constructor (init) {
        super();
        if (init)
            this.add(init);
    }

    add (d) {
        Disposable.canDisposeOrError(d);

        if (Disposable.isDisposed(d))
            return;

        if (this.isDisposed)
            d.dispose();
        else
            this.#disposables.add(d);

        return d;
    }

    delete (d) {
        this.#disposables.delete(d);
        //console.log("DISP RM: %o", this.#disposables);

        if (this.#onEmpty && this.#disposables.size == 0) {
            //console.log("EMTPY COMPOSITE");
            this.#onEmpty();
            this.dispose();
        }

        return d;
    }

    disposeOnEmpty (cb) {
        this.#onEmpty = cb;
        //console.log("SET onEmpty: %o", this.#onEmpty);
        return this;
    }

    _onDispose () {
        this.#disposables.forEach(Disposable.disposeOf);
        this.#disposables.clear();
    }
}
Disposable.Composite = CompositeDisposable;

