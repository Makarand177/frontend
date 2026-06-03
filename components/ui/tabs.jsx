"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

const TabsContext = React.createContext({
    value: undefined,
    onValueChange: () => { }
})

const Tabs = React.forwardRef(({ className, value, onValueChange, defaultValue, children, ...props }, ref) => {
    const [tabDetails, setTabDetails] = React.useState(defaultValue || value)

    // Controlled vs Uncontrolled
    const activeValue = value !== undefined ? value : tabDetails
    const updateValue = onValueChange || setTabDetails

    return (
        <TabsContext.Provider value={{ value: activeValue, onValueChange: updateValue }}>
            <div
                ref={ref}
                className={cn("w-full", className)}
                {...props}
            >
                {children}
            </div>
        </TabsContext.Provider>
    )
})
Tabs.displayName = "Tabs"

const TabsList = React.forwardRef(({ className, ...props }, ref) => (
    <div
        ref={ref}
        className={cn(
            "inline-flex h-11 items-center justify-center rounded-xl border border-slate-200/80 bg-white/80 p-1 text-slate-500 shadow-sm shadow-slate-950/5",
            className
        )}
        {...props}
    />
))
TabsList.displayName = "TabsList"

const TabsTrigger = React.forwardRef(({ className, value, ...props }, ref) => {
    const { value: activeValue, onValueChange } = React.useContext(TabsContext)
    const isActive = activeValue === value

    return (
        <button
            ref={ref}
            type="button"
            className={cn(
                "inline-flex items-center justify-center whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium ring-offset-white transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
                isActive ? "bg-slate-950 text-white shadow-sm shadow-slate-950/20" : "hover:bg-slate-100 hover:text-slate-900",
                className
            )}
            onClick={() => onValueChange(value)}
            {...props}
        />
    )
})
TabsTrigger.displayName = "TabsTrigger"

const TabsContent = React.forwardRef(({ className, value, children, ...props }, ref) => {
    const { value: activeValue } = React.useContext(TabsContext)

    if (activeValue !== value) return null

    return (
        <div
            ref={ref}
            className={cn(
                "mt-2 ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950 focus-visible:ring-offset-2",
                className
            )}
            {...props}
        >
            {children}
        </div>
    )
})
TabsContent.displayName = "TabsContent"

export { Tabs, TabsList, TabsTrigger, TabsContent }
