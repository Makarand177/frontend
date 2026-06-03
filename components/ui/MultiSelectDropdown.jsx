"use client"

import * as React from "react"
import { Check, ChevronsUpDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

// Simple Custom MultiSelect using standard HTML details/summary or state
// We'll use a ref-based click-outside implementation for the dropdown

export function MultiSelectDropdown({
    options,
    selected,
    onChange,
    placeholder = "Select...",
    className
}) {
    const [open, setOpen] = React.useState(false)
    const containerRef = React.useRef(null)

    // Close on click outside
    React.useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setOpen(false)
            }
        }
        document.addEventListener("mousedown", handleClickOutside)
        return () => document.removeEventListener("mousedown", handleClickOutside)
    }, [])

    const handleSelect = (value) => {
        const isSelected = selected.includes(value)
        let newSelected
        if (value === 'all') {
            // If all is clicked, logic depends. Usually "All" clears specific selections or selects everything.
            // Let's say 'all' clears filters (empty array = all) or specific 'all' value?
            // Based on props, we assume 'all' is a special value passed in options.
            // If user selects 'All', we just set selected to ['all'] or []?
            // Let's implement toggle logic passed by parent really, but helper here:
            // If valid option 'all' exists and is clicked:
            if (isSelected) newSelected = [] // deselect all
            else newSelected = ['all']
        } else {
            // If specific item
            if (selected.includes('all')) {
                // If 'all' was selected and we pick specific, remove 'all'
                newSelected = [value]
            } else {
                if (isSelected) newSelected = selected.filter(s => s !== value)
                else newSelected = [...selected, value]
            }
        }
        onChange(newSelected)
    }

    // Sort of assume 'all' is handled by parent, but let's make it robust
    // We treat 'selected' as array of IDs.

    // Display text
    const getDisplayText = () => {
        if (!selected || selected.length === 0) return placeholder
        if (selected.includes('all')) return "All Selected"
        if (selected.length > 2) return `${selected.length} Selected`
        return options
            .filter(opt => selected.includes(opt.value))
            .map(opt => opt.label)
            .join(", ")
    }

    return (
        <div className={cn("relative", className)} ref={containerRef}>
            <Button
                variant="outline"
                role="combobox"
                aria-expanded={open}
                className="w-full justify-between hover:bg-slate-50"
                onClick={() => setOpen(!open)}
            >
                <div className="flex gap-1 flex-wrap overflow-hidden h-6 items-center">
                    {getDisplayText()}
                </div>
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>

            {open && (
                <div className="absolute top-full left-0 z-50 mt-1 w-full rounded-md border bg-white shadow-md max-h-60 overflow-y-auto">
                    <div className="p-1">
                        {options.map((option) => (
                            <div
                                key={option.value}
                                className={cn(
                                    "relative flex select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none cursor-pointer hover:bg-slate-100",
                                    selected.includes(option.value) && "bg-slate-50 font-medium"
                                )}
                                onClick={() => {
                                    handleSelect(option.value)
                                    // Don't close for multi select
                                }}
                            >
                                <div className={cn(
                                    "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                                    selected.includes(option.value) ? "bg-primary text-primary-foreground" : "opacity-50 [&_svg]:invisible"
                                )}>
                                    <Check className={cn("h-4 w-4")} />
                                </div>
                                {option.label}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}
