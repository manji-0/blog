// Bindings and runtime APIs that the generated types do not cover.
declare global {
	namespace Cloudflare {
		interface Env {
			// Declared under `cloudflare.r2_buckets` in void.config.ts.
			R2_ASSETS: R2Bucket;
		}
	}

	// void/env pulls @cloudflare/workers-types into every file, and its
	// HTMLRewriter `Element` shadows these DOM methods with string-only
	// overloads. Restore the DOM signatures for the browser scripts in .astro
	// files; nothing here uses HTMLRewriter.
	interface Element {
		append(...nodes: (Node | string)[]): void;
		prepend(...nodes: (Node | string)[]): void;
		before(...nodes: (Node | string)[]): void;
		after(...nodes: (Node | string)[]): void;
	}

	// workerd extension, absent from the DOM lib that Astro's tsconfig loads.
	interface SubtleCrypto {
		timingSafeEqual(a: ArrayBuffer | ArrayBufferView, b: ArrayBuffer | ArrayBufferView): boolean;
	}
}

export {};
