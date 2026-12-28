import { type MacOsVariants, getMacOsMajorVersion, pickByMacOsVersion } from '@alfredo/macos-version';

export const CONTROL_CENTER_MENU_ITEM = 'com.apple.menuextra.controlcenter';

export interface ControlCenter {
  /** AppleScript handlers with the same names and results on every macOS version. */
  handlers: string;
  modules: { wifi: string; sound: string };
}

/** Elements are matched by AXIdentifier, which unlike labels is not localized. */
const SHARED_HANDLERS = `
on findByIdentifier(parent_element, wanted_value)
    tell application "System Events"
        repeat with candidate in (UI elements of parent_element)
            try
                if (value of attribute "AXIdentifier" of candidate) is wanted_value then return contents of candidate
            end try
        end repeat
    end tell
    return missing value
end findByIdentifier

on waitForClosedPanel()
    tell application "System Events"
        tell application process "ControlCenter"
            repeat 10 times
                if (count of windows) is 0 then return true
                delay 0.1
            end repeat
        end tell
    end tell
    return false
end waitForClosedPanel
`.trim();

const HANDLERS_26 = `
on findMenuBarItem(wanted_value)
    tell application "System Events"
        return my findByIdentifier(menu bar 1 of application process "ControlCenter", wanted_value)
    end tell
end findMenuBarItem

on pressMenuBarItem(wanted_value)
    set menu_bar_item to my findMenuBarItem(wanted_value)
    if menu_bar_item is missing value then return false
    tell application "System Events" to click menu_bar_item
    return true
end pressMenuBarItem

on openModule(cc_panel, module_id)
    set cc_module to my findByIdentifier(cc_panel, module_id)
    if cc_module is missing value then return false
    tell application "System Events" to perform action "AXPress" of cc_module
    return true
end openModule

-- clicking the menu bar item from a module's view does not close the panel, but Escape does
on closePanel(wanted_value)
    tell application "System Events"
        if (count of windows of application process "ControlCenter") is 0 then return
        key code 53
    end tell
    if not (my waitForClosedPanel()) then my pressMenuBarItem(wanted_value)
end closePanel
`.trim();

const HANDLERS_27 = `
-- MenuBarAgent owns the menu bar items, and only its windows also list the ones hidden in the overflow
on findMenuBarItem(wanted_value)
    tell application "System Events"
        tell application process "MenuBarAgent"
            repeat with bar_window in windows
                repeat with item_group in (groups of bar_window)
                    try
                        set menu_bar_item to my findByIdentifier(group 1 of item_group, wanted_value)
                        if menu_bar_item is not missing value then return menu_bar_item
                    end try
                end repeat
            end repeat
        end tell
    end tell
    return missing value
end findMenuBarItem

-- an item hidden in the overflow has no place on screen to click. MenuBarAgent reorders its windows,
-- which can point an earlier reference at another item, so every press finds the item again
on pressMenuBarItem(wanted_value)
    set menu_bar_item to my findMenuBarItem(wanted_value)
    if menu_bar_item is missing value then return false
    tell application "System Events" to perform action "AXPress" of menu_bar_item
    return true
end pressMenuBarItem

-- pressing a control in the module may switch it off, so this uses its "show details" action,
-- found by the "Name:" prefix of custom actions because the name itself is localized
on openModule(cc_panel, module_id)
    set cc_module to my findByIdentifier(cc_panel, module_id)
    if cc_module is missing value then return false
    tell application "System Events"
        repeat with module_control in (UI elements of cc_module)
            repeat with control_action in (actions of module_control)
                if (name of control_action) starts with "Name:" then
                    perform control_action
                    return true
                end if
            end repeat
        end repeat
    end tell
    error "Control Center offers no details for " & module_id
end openModule

-- the first Escape in a module's view only goes back to the main view
on closePanel(wanted_value)
    repeat 3 times
        tell application "System Events"
            if (count of windows of application process "ControlCenter") is 0 then return
            key code 53
        end tell
        if my waitForClosedPanel() then return
    end repeat
end closePanel
`.trim();

const CONTROL_CENTER_VARIANTS: MacOsVariants<ControlCenter> = {
  26: {
    handlers: `${SHARED_HANDLERS}\n\n${HANDLERS_26}`,
    modules: { wifi: 'controlcenter-wifi', sound: 'controlcenter-volume' },
  },
  27: {
    handlers: `${SHARED_HANDLERS}\n\n${HANDLERS_27}`,
    modules: { wifi: 'module-WiFi', sound: 'module-Sound' },
  },
};

export async function getControlCenter(): Promise<ControlCenter> {
  const majorVersion = await getMacOsMajorVersion();

  return pickByMacOsVersion(CONTROL_CENTER_VARIANTS, majorVersion);
}
