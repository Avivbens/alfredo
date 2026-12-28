# control-center

AppleScript handlers that reach Control Center on each supported macOS version.

`getControlCenter()` returns the `handlers` to put at the top of a script, and the `modules` identifiers:

- `findByIdentifier(parent_element, wanted_value)` returns the matching child, or `missing value`.
- `pressMenuBarItem(wanted_value)` opens or closes the panel of a menu bar item. It returns `false` when the item is missing.
- `openModule(cc_panel, module_id)` opens the detail list of a module. It returns `false` when the module is missing.
- `closePanel(wanted_value)` closes the open panel of a menu bar item. It does nothing when no panel is open.

To support a new macOS version, add a variant to `CONTROL_CENTER_VARIANTS`.
