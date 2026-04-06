/* Test Disposables */

import { assert }               from "chai";

import { Disposable }           from "../lib/disposables.js";
import { DisposedError }        from "../lib/errors.js";

function hasMethod (o, meth) {
    it(`provides method .${meth}`, () => {
        assert.property(o, meth);
        assert.isFunction(o[meth]);
    });
}

function hasSymMethod (o, sym) {
    it(`provides method [${sym.description}]`, () => {
        assert(sym in o);
        assert.isFunction(o[sym]);
    });
}

function isDisposable (d) {
    it("returns a Disposable", () => assert.instanceOf(d, Disposable));
    hasMethod(d, "dispose");
    hasSymMethod(d, Symbol.dispose);
    hasMethod(d, "_throwIfDisposed");
    it("is not initially .isDisposed", () => assert.propertyVal(d, "isDisposed", false));
}

describe("Disposable", () => {
    describe("constructor", () => {
        const d = new Disposable();
        isDisposable(d);
        it("does not provide ._onDispose", () => assert.notProperty(d, "_onDispose"));
    });
    describe(".dispose", () => {
        let done = 0;
        const d = new Disposable();
        d._onDispose = () => { done++; };

        d.dispose();
        d.dispose();

        it("calls ._onDispose once",    () => assert.equal(done, 1));
        it("sets .isDisposed",          () => assert(d.isDisposed));
        it("triggers _throwIfDisposed", () => 
            assert.throws(() => d._throwIfDisposed(), DisposedError));
    });
    describe("[Symbol.dispose]", () => {
        const D = class extends Disposable { 
            disposed = 0;
            disposeCalled = 0;
            dispose () {
                this.disposeCalled++;
                super.dispose();
            }
            _onDispose () { this.disposed++ }
        };

        const d1 = new D();
        d1[Symbol.dispose]();
        d1[Symbol.dispose]();
        d1.dispose();
        it("disposes once",             () => assert.equal(d1.disposed, 1))
        it("calls .dispose every time", () => assert.equal(d1.disposeCalled, 3));
        it("sets .isDisposed",          () => assert(d1.isDisposed));

        let d2;
        {
            using d3 = new D();
            d2 = d3;
        }
        it("works via using",           () => assert.equal(d2.disposed, 1));
    });
});
