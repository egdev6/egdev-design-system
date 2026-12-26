# @egdev/mcp

Offline, read-only MCP over the `@egdev/system` artifact. Install both tarballs from the same release into a consumer and use Node 24. The server exposes `list_components`, `get_component`, `get_tokens`, `get_material_recipe`, `get_design_system_md`, `find_capability` and `draft_consumer_request`. Successful results include the artifact's version identity. `get_design_system_md` returns `systemMd` rendered by `@egdev/system` from the same artifact. This stdio server is separate from [Storybook MCP](../../docs/MCP.md).

See the [usage examples](#usage-examples) for SDK requests and responses.

## Client configuration

Replace `/absolute/path/to/consumer` with the directory containing the installed tarballs. Pi (`.pi/mcp.json` in a trusted project):

<!-- mcp-config:pi -->
```json
{
  "mcpServers": {
    "egdev": {
      "command": "/absolute/path/to/consumer/node_modules/.bin/egdev-mcp",
      "args": []
    }
  }
}
```
<!-- /mcp-config:pi -->

Claude Desktop (`claude_desktop_config.json`):

<!-- mcp-config:claude-desktop -->
```json
{
  "mcpServers": {
    "egdev": {
      "command": "/absolute/path/to/consumer/node_modules/.bin/egdev-mcp",
      "args": []
    }
  }
}
```
<!-- /mcp-config:claude-desktop -->

Run `pi mcp list` to check the configured connection. The repository's `pnpm test:mcp:packed` also connects an SDK client to the installed binary and calls every tool. No network or HTTP transport is used by the server.

## Usage examples

These examples use `@egdev/mcp` 0.6.9 and `@egdev/system` 0.33.2 from the same release. Pass each request object to an MCP SDK client's `callTool(request)` after connecting to the server. The responses show the MCP envelope: successful `content[0].text` is a JSON-serialized string, so parse that string to access the result; it is not a top-level result or `structuredContent`. The complete `designSystem` identity identifies the artifact used for these examples. Responses from a different release can differ.

### Get a component

`name` is required. The `catalog` field may be `null` when the component has no catalog entry.

<!-- mcp-example:get_component -->
Request:

```json mcp-request
{
  "name": "get_component",
  "arguments": { "name": "AspectRatio" }
}
```

Complete success response:

```json mcp-response
{
  "content": [
    {
      "type": "text",
      "text": "{\"designSystem\":{\"name\":\"egdev-design-system\",\"schemaVersion\":\"1.0.0\",\"packages\":[{\"name\":\"@egdev/tokens\",\"version\":\"0.16.1\"},{\"name\":\"@egdev/ui\",\"version\":\"0.31.2\"}]},\"component\":{\"name\":\"AspectRatio\",\"package\":\"@egdev/ui\",\"source\":\"packages/ui/src/primitives/aspect-ratio/types.ts\",\"summary\":\"Reserves responsive proportions without adding paint, clipping or media semantics.\",\"props\":[{\"name\":\"ratio\",\"type\":\"number\",\"required\":false,\"default\":\"1\",\"description\":\"Width divided by height. Non-positive, non-finite or unrepresentable\\nreciprocal percentages fall back to a square. The parent owns width.\",\"deprecated\":false}],\"variants\":[{\"name\":\"aspectRatioVariants\",\"classes\":[\"min-w-0\"]}],\"parts\":[],\"composedOf\":[],\"anatomy\":[{\"name\":\"aspectRatioVariants\",\"base\":[],\"variants\":{},\"compounds\":[]}],\"layout\":[],\"surfaceUsage\":[],\"surface\":\"common\"},\"catalog\":{\"name\":\"AspectRatio\",\"level\":\"primitive\",\"package\":\"@egdev/ui\",\"radix\":\"AspectRatio\",\"composes\":[],\"action\":\"nuevo\",\"available\":true,\"surface\":\"common\"}}"
    }
  ]
}
```
<!-- mcp-response-sha256: 099068c266e0ff6f6935a728ed9799bbc1f0d03ca34ca13b587a2335e4e3979c -->
<!-- /mcp-example:get_component -->

An unknown name returns an error envelope. Its text is plain text, **not** serialized JSON:

<!-- mcp-example:get_component_unknown -->
Request:

```json mcp-request
{
  "name": "get_component",
  "arguments": { "name": "absent" }
}
```

Complete error response:

```json mcp-response
{
  "isError": true,
  "content": [
    { "type": "text", "text": "Unknown component: absent" }
  ]
}
```
<!-- /mcp-example:get_component_unknown -->

### List components

Both `package` and `level` are optional string filters. Unavailable rows include `status` when the artifact publishes it. A `family` such as `Toast` or `LiveBand` still has `available: false` here: the family name itself is not an export.

<!-- mcp-example:list_components -->
Request:

```json mcp-request
{
  "name": "list_components",
  "arguments": { "package": "@egdev/ui", "level": "template" }
}
```

Complete success response:

```json mcp-response
{
  "content": [
    {
      "type": "text",
      "text": "{\"designSystem\":{\"name\":\"egdev-design-system\",\"schemaVersion\":\"1.0.0\",\"packages\":[{\"name\":\"@egdev/tokens\",\"version\":\"0.16.1\"},{\"name\":\"@egdev/ui\",\"version\":\"0.31.2\"}]},\"components\":[{\"name\":\"AppShell\",\"package\":\"@egdev/ui\",\"level\":\"template\",\"available\":true},{\"name\":\"SectionShell\",\"package\":\"@egdev/ui\",\"level\":\"template\",\"available\":true},{\"name\":\"WebTemplate\",\"package\":\"@egdev/ui\",\"level\":\"template\",\"available\":true}],\"total\":3}"
    }
  ]
}
```
<!-- mcp-response-sha256: 9eb83ad5db1b1275c9aed5b95bcfe05ba9037904bfe361af19007934886a9b04 -->
<!-- /mcp-example:list_components -->

### Get tokens

Both `group` and `prefix` are optional string filters.

<!-- mcp-example:get_tokens -->
Request:

```json mcp-request
{
  "name": "get_tokens",
  "arguments": { "group": "root", "prefix": "--ambient-angle" }
}
```

Complete success response:

```json mcp-response
{
  "content": [
    {
      "type": "text",
      "text": "{\"designSystem\":{\"name\":\"egdev-design-system\",\"schemaVersion\":\"1.0.0\",\"packages\":[{\"name\":\"@egdev/tokens\",\"version\":\"0.16.1\"},{\"name\":\"@egdev/ui\",\"version\":\"0.31.2\"}]},\"tokens\":[{\"name\":\"--ambient-angle\",\"value\":\"315\",\"group\":\"root\"}],\"total\":1}"
    }
  ]
}
```
<!-- mcp-response-sha256: 5f8732d8ea1293ff44fc387d0f6486adf3a43d5f64d4775fe07cb58218cb4683 -->
<!-- /mcp-example:get_tokens -->

### Get a Material recipe

`id` is optional; omit it to list all recipes.

<!-- mcp-example:get_material_recipe -->
Request:

```json mcp-request
{
  "name": "get_material_recipe",
  "arguments": { "id": "Well" }
}
```

Complete success response:

```json mcp-response
{
  "content": [
    {
      "type": "text",
      "text": "{\"designSystem\":{\"name\":\"egdev-design-system\",\"schemaVersion\":\"1.0.0\",\"packages\":[{\"name\":\"@egdev/tokens\",\"version\":\"0.16.1\"},{\"name\":\"@egdev/ui\",\"version\":\"0.31.2\"}]},\"recipes\":[{\"id\":\"Well\",\"semantics\":\"Recessed fill.\",\"tokens\":[\"--color-surface-0\",\"--shadow-well\"]}]}"
    }
  ]
}
```
<!-- mcp-response-sha256: c65fc9d27274d477ce6d02e5ae2b264120a55fe9c78c0ce718d8e6ef3acff066 -->
<!-- /mcp-example:get_material_recipe -->

### Get the design-system reference

Pass `{ "surface": "app" }` for the app guide or `{ "surface": "web" }` for the website guide. Each includes its own components and the common ones; omit `surface` for the full guide. The response below is **an excerpt**, not a complete copyable response: `content[0].text` is truncated within the serialized `systemMd` string.

<!-- mcp-example:get_design_system_md -->
Request:

```json mcp-request
{
  "name": "get_design_system_md",
  "arguments": { "surface": "app" }
}
```

Success response excerpt:

```json mcp-response-excerpt
{
  "content": [
    {
      "type": "text",
      "text": "{\"designSystem\":{\"name\":\"egdev-design-system\",\"schemaVersion\":\"1.0.0\",\"packages\":[{\"name\":\"@egdev/tokens\",\"version\":\"0.16.1\"},{\"name\":\"@egdev/ui\",\"version\":\"0.31.2\"}]},\"systemMd\":\"## Composition guide\\n\\nStart with an existing organism; other"
    }
  ]
}
```
<!-- mcp-response-sha256: 5f59fbb5519b365694c099e7f9cefe1100c0e8c70de2c621a089e5dba831b26c -->
<!-- /mcp-example:get_design_system_md -->

### Find a capability

`find_capability` answers "is there a component, prop, variant, composition or token for this?" from the installed artifact alone: no network and no model. Pass a free-text `need`, exact hints (`component`, `prop`, `variant`) or both; at least one of `need`, `component`, `prop` or `variant` is required, and `register` (for example `pulso`) only adds scoped values to the matches.

- Optional `surface` limits component discovery and claims to `web` or `app` plus common components and can be combined with `register` (for example `{ "need": "footer", "surface": "web", "register": "pulso" }`). Tokens remain searchable on either surface. Neither filter is a query by itself; without `surface`, search and its response are unchanged.
- `status` is `found`, `composition`, `not_exported`, `candidates`, `unverifiable` or `not_found`. `available` is `true` only for `found`, and even then it means a strong match exists, not that it meets your need: confirm it with `get_component`.
- A claim such as `Button` with `variant` `danger` is checked hint by hint in `checks`; one refuted hint fails the claim although the component exists.
- Every match carries a `confidence` label (`exact`, `strong`, `partial` or `weak`), never a numeric score. `unmatchedTerms`, `caveats`, `searched` and `omitted` show what was and was not covered.
- `not_found` never proves that the need cannot be met. Read `guidance`: it points to a documented composition or to a consumer request.

A need that matches a name returns the ranked matches:

<!-- mcp-example:find_capability -->
Request:

```json mcp-request
{
  "name": "find_capability",
  "arguments": { "need": "progress bar" }
}
```

Complete success response:

```json mcp-response
{
  "content": [
    {
      "type": "text",
      "text": "{\"designSystem\":{\"name\":\"egdev-design-system\",\"schemaVersion\":\"1.0.0\",\"packages\":[{\"name\":\"@egdev/tokens\",\"version\":\"0.16.1\"},{\"name\":\"@egdev/ui\",\"version\":\"0.31.2\"}]},\"query\":{\"need\":\"progress bar\",\"component\":null,\"prop\":null,\"variant\":null,\"register\":null,\"terms\":[\"progress\",\"bar\"],\"mode\":\"discovery\"},\"available\":true,\"status\":\"found\",\"matches\":[{\"rank\":1,\"kind\":\"component\",\"component\":\"ProgressBar\",\"level\":\"atom\",\"source\":\"packages/ui/src/atoms/progress-bar/types.ts\",\"excerpt\":\"Passive horizontal progress in percent: a Radix Progress track with a scaled fill\",\"confidence\":\"exact\",\"coverage\":1,\"matchedTerms\":[\"progress\",\"bar\"],\"why\":[\"export name \\\"ProgressBar\\\" matches: progress, bar\"],\"availability\":{\"state\":\"available\",\"package\":\"@egdev/ui\"}},{\"rank\":2,\"kind\":\"recipe-helper\",\"component\":\"progressBarVariants\",\"source\":\"packages/ui/src/atoms/progress-bar/types.ts\",\"confidence\":\"partial\",\"coverage\":1,\"matchedTerms\":[\"progress\",\"bar\"],\"why\":[\"export name \\\"progressBarVariants\\\" matches: progress, bar\"],\"availability\":{\"state\":\"available\",\"package\":\"@egdev/ui\"}},{\"rank\":3,\"kind\":\"component\",\"component\":\"TabBar\",\"level\":\"organism\",\"source\":\"packages/ui/src/organisms/tab-bar/types.ts\",\"excerpt\":\"Named native destination links; the consumer owns routing and placement\",\"confidence\":\"partial\",\"coverage\":0.5,\"matchedTerms\":[\"bar\"],\"why\":[\"export name \\\"TabBar\\\" matches: bar\"],\"availability\":{\"state\":\"available\",\"package\":\"@egdev/ui\"}},{\"rank\":4,\"kind\":\"component\",\"component\":\"TopBar\",\"level\":\"organism\",\"source\":\"packages/ui/src/organisms/top-bar/types.ts\",\"excerpt\":\"Fixed site navigation; the host owns routing, clearance and supplied controls\",\"confidence\":\"partial\",\"coverage\":0.5,\"matchedTerms\":[\"bar\"],\"why\":[\"export name \\\"TopBar\\\" matches: bar\"],\"availability\":{\"state\":\"available\",\"package\":\"@egdev/ui\"}}],\"unmatchedTerms\":[],\"caveats\":[],\"searched\":{\"exports\":194,\"props\":755,\"variantValues\":1167,\"catalogRows\":119,\"recipes\":4,\"tokens\":334},\"omitted\":4,\"guidance\":\"Matches found in the installed artifact. Confirm with get_component before using one: a match shows that a name exists, not that it meets your need.\"}"
    }
  ]
}
```
<!-- mcp-response-sha256: 1a28f1d6d9d77c2d2b2ac5796cfcecc7218c4a7d71e5fe5b24374f600c47db58 -->
<!-- /mcp-example:find_capability -->

A claim in which the component exists but the variant does not is `not_found`; `checks` names the refuted hint and the known values, and the partial matches show where `danger` does exist:

<!-- mcp-example:find_capability_claim -->
Request:

```json mcp-request
{
  "name": "find_capability",
  "arguments": { "component": "Button", "prop": "variant", "variant": "danger" }
}
```

Complete success response:

```json mcp-response
{
  "content": [
    {
      "type": "text",
      "text": "{\"designSystem\":{\"name\":\"egdev-design-system\",\"schemaVersion\":\"1.0.0\",\"packages\":[{\"name\":\"@egdev/tokens\",\"version\":\"0.16.1\"},{\"name\":\"@egdev/ui\",\"version\":\"0.31.2\"}]},\"query\":{\"need\":null,\"component\":\"Button\",\"prop\":\"variant\",\"variant\":\"danger\",\"register\":null,\"terms\":[],\"mode\":\"claim\"},\"available\":false,\"status\":\"not_found\",\"matches\":[{\"rank\":1,\"kind\":\"component\",\"component\":\"Button\",\"level\":\"atom\",\"source\":\"packages/ui/src/atoms/button/types.ts\",\"excerpt\":\"Labelled Material action; Slot preserves the semantics and DOM ref of a composed child\",\"confidence\":\"exact\",\"why\":[\"component hint equals export name \\\"Button\\\"\"],\"availability\":{\"state\":\"available\",\"package\":\"@egdev/ui\"}},{\"rank\":2,\"kind\":\"prop\",\"component\":\"Button\",\"prop\":\"variant\",\"excerpt\":\"Material treatment\",\"valuesKnown\":true,\"convention\":{\"id\":\"visual-treatment\",\"status\":\"approved\",\"meaning\":\"A structural alternative within a component's responsibility.\"},\"confidence\":\"exact\",\"why\":[\"prop hint equals prop \\\"variant\\\" of \\\"Button\\\"\"],\"availability\":{\"state\":\"available\",\"package\":\"@egdev/ui\"}},{\"rank\":3,\"kind\":\"variant\",\"component\":\"AlertDialogContent\",\"variant\":{\"axis\":\"tone\",\"value\":\"danger\"},\"confidence\":\"partial\",\"why\":[\"value \\\"danger\\\" exists on axis \\\"tone\\\" of \\\"AlertDialogContent\\\"\"],\"availability\":{\"state\":\"available\",\"package\":\"@egdev/ui\"}},{\"rank\":4,\"kind\":\"variant\",\"component\":\"Badge\",\"variant\":{\"axis\":\"tone\",\"value\":\"danger\"},\"confidence\":\"partial\",\"why\":[\"value \\\"danger\\\" exists on axis \\\"tone\\\" of \\\"Badge\\\"\"],\"availability\":{\"state\":\"available\",\"package\":\"@egdev/ui\"}},{\"rank\":5,\"kind\":\"variant\",\"component\":\"Heading\",\"variant\":{\"axis\":\"foreground\",\"value\":\"danger\"},\"confidence\":\"partial\",\"why\":[\"value \\\"danger\\\" exists on axis \\\"foreground\\\" of \\\"Heading\\\"\"],\"availability\":{\"state\":\"available\",\"package\":\"@egdev/ui\"}},{\"rank\":6,\"kind\":\"variant\",\"component\":\"Indicator\",\"variant\":{\"axis\":\"tone\",\"value\":\"danger\"},\"confidence\":\"partial\",\"why\":[\"value \\\"danger\\\" exists on axis \\\"tone\\\" of \\\"Indicator\\\"\"],\"availability\":{\"state\":\"available\",\"package\":\"@egdev/ui\"}}],\"unmatchedTerms\":[],\"checks\":[{\"hint\":\"component\",\"value\":\"Button\",\"result\":\"found\"},{\"hint\":\"prop\",\"value\":\"variant\",\"result\":\"found\"},{\"hint\":\"variant\",\"value\":\"danger\",\"result\":\"not_found\",\"detail\":\"known values: dark, neutral, primary, secondary\"}],\"caveats\":[],\"searched\":{\"exports\":194,\"props\":755,\"variantValues\":1167,\"catalogRows\":119,\"recipes\":4,\"tokens\":334},\"omitted\":0,\"guidance\":\"The claim does not hold in the installed artifact (see checks); partial matches show where the missing piece exists elsewhere. If the need is real and no alternative covers it, consider a consumer request (draft_consumer_request) that describes the outcome, not a solution.\"}"
    }
  ]
}
```
<!-- mcp-response-sha256: 7fa27a59544ebb372cafd128c60ae43dcbcf3e65576b89467cb9c1c634ab2806 -->
<!-- /mcp-example:find_capability_claim -->

A need with no vocabulary in common with the artifact is an explicit "not available":

<!-- mcp-example:find_capability_not_found -->
Request:

```json mcp-request
{
  "name": "find_capability",
  "arguments": { "need": "quantum flux capacitor" }
}
```

Complete success response:

```json mcp-response
{
  "content": [
    {
      "type": "text",
      "text": "{\"designSystem\":{\"name\":\"egdev-design-system\",\"schemaVersion\":\"1.0.0\",\"packages\":[{\"name\":\"@egdev/tokens\",\"version\":\"0.16.1\"},{\"name\":\"@egdev/ui\",\"version\":\"0.31.2\"}]},\"query\":{\"need\":\"quantum flux capacitor\",\"component\":null,\"prop\":null,\"variant\":null,\"register\":null,\"terms\":[\"quantum\",\"flux\",\"capacitor\"],\"mode\":\"discovery\"},\"available\":false,\"status\":\"not_found\",\"matches\":[],\"unmatchedTerms\":[\"quantum\",\"flux\",\"capacitor\"],\"caveats\":[{\"code\":\"UNMATCHED_TERMS\",\"message\":\"No name or value in the artifact matched: quantum, flux, capacitor.\"}],\"searched\":{\"exports\":194,\"props\":755,\"variantValues\":1167,\"catalogRows\":119,\"recipes\":4,\"tokens\":334},\"omitted\":0,\"guidance\":\"Nothing in the installed artifact matched. This does not prove the need cannot be met by composing existing parts: check the composition guide in get_design_system_md, then consider a consumer request (draft_consumer_request) that describes the outcome, not a solution.\"}"
    }
  ]
}
```
<!-- mcp-response-sha256: 0260b227ad6d2b5d5371b004033fe10d1f3abef5de40877cddefd9051b5e49fc -->
<!-- /mcp-example:find_capability_not_found -->

With `register`, a token that the register overrides also reports its scoped value as `registerValue`; the token keeps its default `value`, and an unknown register adds the `UNKNOWN_REGISTER` caveat with the known list:

<!-- mcp-example:find_capability_register -->
Request:

```json mcp-request
{
  "name": "find_capability",
  "arguments": { "need": "content max", "surface": "web", "register": "pulso" }
}
```

Complete success response:

```json mcp-response
{
  "content": [
    {
      "type": "text",
      "text": "{\"designSystem\":{\"name\":\"egdev-design-system\",\"schemaVersion\":\"1.0.0\",\"packages\":[{\"name\":\"@egdev/tokens\",\"version\":\"0.16.1\"},{\"name\":\"@egdev/ui\",\"version\":\"0.31.2\"}]},\"query\":{\"need\":\"content max\",\"component\":null,\"prop\":null,\"variant\":null,\"register\":\"pulso\",\"surface\":\"web\",\"terms\":[\"content\",\"max\"],\"mode\":\"discovery\"},\"available\":true,\"status\":\"found\",\"matches\":[{\"rank\":1,\"kind\":\"token\",\"token\":{\"name\":\"--content-max\",\"group\":\"root\",\"value\":\"1024px\"},\"registerValue\":\"1200px\",\"confidence\":\"exact\",\"coverage\":1,\"matchedTerms\":[\"content\",\"max\"],\"why\":[\"token name \\\"--content-max\\\" matches: content, max\"],\"availability\":{\"state\":\"available\",\"package\":\"@egdev/tokens\"}},{\"rank\":2,\"kind\":\"part\",\"component\":\"CollapsibleContent\",\"source\":\"packages/ui/src/molecules/collapsible/types.ts\",\"excerpt\":\"Native presence boundary with an optional retained, closed-hidden subtree\",\"confidence\":\"partial\",\"coverage\":0.5,\"matchedTerms\":[\"content\"],\"why\":[\"export name \\\"CollapsibleContent\\\" matches: content\"],\"availability\":{\"state\":\"available\",\"package\":\"@egdev/ui\"}},{\"rank\":3,\"kind\":\"part\",\"component\":\"DialogContent\",\"source\":\"packages/ui/src/molecules/dialog/types.ts\",\"excerpt\":\"Modal panel with an owned title and optional description\",\"confidence\":\"partial\",\"coverage\":0.5,\"matchedTerms\":[\"content\"],\"why\":[\"export name \\\"DialogContent\\\" matches: content\"],\"availability\":{\"state\":\"available\",\"package\":\"@egdev/ui\"}},{\"rank\":4,\"kind\":\"part\",\"component\":\"PopoverContent\",\"source\":\"packages/ui/src/molecules/popover/types.ts\",\"excerpt\":\"Internally portalled named dialog on the existing Surface overlay treatment\",\"confidence\":\"partial\",\"coverage\":0.5,\"matchedTerms\":[\"content\"],\"why\":[\"export name \\\"PopoverContent\\\" matches: content\"],\"availability\":{\"state\":\"available\",\"package\":\"@egdev/ui\"}}],\"unmatchedTerms\":[],\"caveats\":[],\"searched\":{\"exports\":180,\"props\":698,\"variantValues\":1103,\"catalogRows\":107,\"recipes\":4,\"tokens\":334},\"omitted\":15,\"guidance\":\"Matches found in the installed artifact. Confirm with get_component before using one: a match shows that a name exists, not that it meets your need.\"}"
    }
  ]
}
```
<!-- mcp-response-sha256: 075b97d7484c84aec0a3161833bfc3c8da04efdae915d0dae411125fb1302eb4 -->
<!-- /mcp-example:find_capability_register -->

### Draft a consumer request

`draft_consumer_request` returns the issue text for the repository's [Consumer request form](../../docs/distribution/consumer-requests.md), so an app agent can follow the flow without leaving its session: `title`, `body` (exactly the form's sections), `labels`, `formUrl`, `complete`, `warnings`, a `pendingPlaceholder` and `nextSteps`. It never opens, edits or comments on an issue and sends nothing anywhere. Show the draft to the user and file it only with their approval, by pasting each section into the form at `formUrl`.

- `consumerApp`, `outcome` and `consumerIssue` are required. `outcome` says what the interface must do for the app, not which component, prop or other solution to build: the design system decides. `consumerIssue` is an https URL or `owner/repo#number`, which is normalized to the issue URL.
- The two pre-flight boxes stay unchecked unless you set `duplicateSearchDone` (only after searching open and closed issues in egdev6/egdev-design-system: the tool cannot) and `understandsDsDecides`. An unchecked box raises a warning and `complete` is `false`.
- `warnings` never block. They flag solution-like wording or code in the outcome, a very short outcome, a link that is not a GitHub issue, a mitigation without a code marker, a derived title and form headings inside values. The checks are heuristics and English-only.
- `pendingPlaceholder` gives the `TODO(egdev-design-system#TBD-<slug>)` code marker and the `<localRepo>#TBD-<slug>` allowlist issue to use until the issue exists. Replace `<localRepo>` with the `localRepo` value of the app's `egdev-ds.json` (the server cannot see it), and both placeholders with the real issue number before merging.

The app and issue below are fictional. The `body` is the form shape byte for byte, and `designSystem` stays beside it, not inside it:

<!-- mcp-example:draft_consumer_request -->
Request:

```json mcp-request
{
  "name": "draft_consumer_request",
  "arguments": {
    "consumerApp": "Example app",
    "outcome": "The settings page shows numbered progress across three steps and exposes the current step to assistive technology.",
    "consumerIssue": "https://github.com/example-org/example-app/issues/12",
    "mitigation": "The page shows plain text for now. Marker: TODO(egdev-design-system#TBD-show-numbered-progress-across-three); allowlist entry: <localRepo>#TBD-show-numbered-progress-across-three.",
    "summary": "show numbered progress across three steps",
    "duplicateSearchDone": true,
    "understandsDsDecides": true
  }
}
```

Complete success response:

```json mcp-response
{
  "content": [
    {
      "type": "text",
      "text": "{\"designSystem\":{\"name\":\"egdev-design-system\",\"schemaVersion\":\"1.0.0\",\"packages\":[{\"name\":\"@egdev/tokens\",\"version\":\"0.16.1\"},{\"name\":\"@egdev/ui\",\"version\":\"0.31.2\"}]},\"title\":\"Consumer request: show numbered progress across three steps\",\"body\":\"### Pre-flight checks\\n\\n- [x] I searched existing issues and found no duplicate.\\n- [x] I understand that the design system decides the solution using [CATALOGACION.md](https://github.com/egdev6/egdev-design-system/blob/main/docs/CATALOGACION.md).\\n\\n### Consumer app\\n\\nExample app\\n\\n### Interface outcome\\n\\nThe settings page shows numbered progress across three steps and exposes the current step to assistive technology.\\n\\n### Consumer issue link\\n\\nhttps://github.com/example-org/example-app/issues/12\\n\\n### Current mitigation\\n\\nThe page shows plain text for now. Marker: TODO(egdev-design-system#TBD-show-numbered-progress-across-three); allowlist entry: <localRepo>#TBD-show-numbered-progress-across-three.\\n\",\"labels\":[\"enhancement\"],\"formUrl\":\"https://github.com/egdev6/egdev-design-system/issues/new?template=consumer_request.yml\",\"complete\":true,\"warnings\":[],\"pendingPlaceholder\":{\"slug\":\"show-numbered-progress-across-three\",\"codeMarker\":\"// TODO(egdev-design-system#TBD-show-numbered-progress-across-three): Replace with the design-system solution once released.\",\"allowlistIssue\":\"<localRepo>#TBD-show-numbered-progress-across-three\"},\"nextSteps\":[\"Show this draft to the user and file it only with their approval; this tool does not open issues.\",\"Open https://github.com/egdev6/egdev-design-system/issues/new?template=consumer_request.yml and paste each section into the matching field; the form applies the enhancement label.\",\"Only the design-system-dependent part of the work waits at this request; the rest of the consumer PR can continue.\",\"Until the issue exists, mark affected code with pendingPlaceholder.codeMarker and an issue-backed allowlist entry; replace the placeholder with the real issue number before merging.\",\"This issue closes when the release that ships the change is published, not when the PR merges.\",\"The text is posted in egdev6/egdev-design-system: keep private or confidential details out.\"]}"
    }
  ]
}
```
<!-- mcp-response-sha256: f7a7cbcae5614b5030a03a98a97f8ee1b7350d4d4f8976402c95b997517ba3fd -->
<!-- /mcp-example:draft_consumer_request -->

A call that cannot produce a draft returns one plain-text line, **not** serialized JSON:

<!-- mcp-example:draft_consumer_request_invalid -->
Request:

```json mcp-request
{
  "name": "draft_consumer_request",
  "arguments": {
    "consumerApp": "  ",
    "outcome": "The settings page shows numbered progress across three steps and exposes the current step to assistive technology.",
    "consumerIssue": "https://github.com/example-org/example-app/issues/12"
  }
}
```

Complete error response:

```json mcp-response
{
  "isError": true,
  "content": [
    { "type": "text", "text": "Invalid consumer request: consumerApp is required" }
  ]
}
```
<!-- /mcp-example:draft_consumer_request_invalid -->

### What the lookup can and cannot tell you

`find_capability` reports what it could verify in the installed artifact, and says so where it could not:

- A component's summary supplies a short `excerpt`. Summary-only matches need two distinct search terms and appear only when no stronger match exists; they never make the result `found`. A need phrased without any design-system vocabulary can still come back `not_found` even if a composition would cover it. Prop naming `convention` can include a `meaning`. Naming aliases point to real props as partial matches; they are not accepted props.
- Enum claims prefer the values published from the TypeScript prop, not its CVA recipe. For example, `Icon.name=download` and `Text.variant=eyebrow` are `found`. This does not verify combinations across props. Older artifacts fall back to a same-name anatomy axis and report `unverifiable` when neither list exists. Value claims on non-enum unions with a named type, such as `Gauge.size=banana`, are also `unverifiable`.
- The catalog distinguishes `family`, `composition`, `absorbed` and `retired` rows. A retired match lists its `replacement` exports and links to the retirement record (`recordUrl`); a `main` link may be newer than the installed release. Legacy catalog labels point to successors without returning `found`. Older artifacts fall back to catalog-based inference and link to the catalog when no reason is known.
- Tokens match by name only. Equal values do not mean equal meaning, so there is no lookup by value.
- A small hand-written synonym table (for example `modal` to `dialog`) can lift a match to `partial`, never to `found`.
