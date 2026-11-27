---
name: Dependency security compatibility boundaries
description: Constraints for Expo dependency security upgrades and Orval catalog inference.
---

Prefer compatible Expo SDK updates and inspect consumer APIs before overriding
transitive dependencies across majors.

**Why:** SDK 54 has two Metro versions, both expecting a callable CommonJS
image-size API accepting paths and buffers. The secure 2.x API is not
interchangeable. Removing an audit entry with a global override alone can break
native bundle asset processing.

**How to apply:** Verify every active Metro consumer, not just the React Native
copy. Keep SDK compatibility and test both buffer and filesystem assets when
adapting a transitive major; all-platform export complements those tests.

Orval must use the consuming package's metadata, not the generator's manifest
or a nonexistent manifest inside its source directory.

**Why:** During a generator upgrade, wrong/missing target metadata selected React
Query output for the wrong major and incompatible Zod output. Consumers later
migrated to patched Zod 4; use their current manifests rather than an old major.

**How to apply:** Keep generator output explicitly aligned with the application's
React Query and Zod majors. Compile and import generated validators against the
actual consumer dependencies; generation alone can succeed with incompatible APIs.

Verify local security patches by exercising the installed behavior, not merely
by finding a patch hash in the lockfile or virtual-store directory.

**Why:** Prepopulated task dependencies have contained unpatched files even under
patch-hashed directory names. An incremental install preserved them; a forced
frozen-lockfile reinstall restored the declared patches.

**How to apply:** Keep behavioral security tests for local patches, and use a
clean reinstall if actual consumer behavior contradicts the patched lockfile.
