'use client'
import { Bell, User } from 'lucide-react'

export default function Header() {
  return (
    <header className="h-16 bg-white border-b border-slate-200 fixed top-0 right-0 left-64 z-10">
      <div className="flex items-center justify-between h-full px-6">
        <div>
          <h2 className="text-lg font-semibold text-slate-800">Dashboard</h2>
          <p className="text-sm text-slate-500">Welcome back, Atish!</p>
        </div>

        <div className="flex items-center gap-4">
          <button className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
            <Bell size={20} className="text-slate-600" />
          </button>
          <button className="flex items-center gap-2 p-2 hover:bg-slate-100 rounded-lg transition-colors">
            <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
              <User size={16} className="text-white" />
            </div>
            <span className="text-sm font-medium text-slate-700">Atish N.</span>
          </button>
        </div>
      </div>
    </header>
  )
}
