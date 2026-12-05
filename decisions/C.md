# C · Buyer calls

The stored chat question includes a buyer name and street address. The call renders the same template with an empty name and a localized reference to the original address. Change the call substitutions in `src/call/session.ts` if the shared template changes.

Call sessions require the existing chat question to be open. The session reads the audited order snapshot and proposal level because a later signal refresh can change the level the caller would otherwise hear. The answer endpoint delegates to the chat handler and speaks the confirmation stored after that reply. Actions stay in the existing engine.

The first-caption deadline runs from Answer and reveals a chat link while the call continues up to its overall limit. The data channel can be open before any audio arrives. Adjust `connect_ms` in `config/call.json` to change when the link appears.

The call localizes the stored disruption name for the selected language. The merged chat handler still writes proposal reasons to some hold confirmation rows, so the call uses the reply's audited disruption type for those rows. Remove that fallback once hold confirmations always store the localized name.
