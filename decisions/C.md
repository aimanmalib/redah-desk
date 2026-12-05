# C · Buyer calls

The stored chat question includes a buyer name and street address. The call renders the same template with an empty name and a localized reference to the original address. Change the call substitutions in `src/call/session.ts` if the shared template changes.

Call sessions require the existing chat question to be open. The session reads the audited order snapshot and proposal level because a later signal refresh can change the level the caller would otherwise hear. The answer endpoint delegates to the chat handler and speaks the confirmation stored after that reply. Actions stay in the existing engine.
