'use client'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Info } from 'lucide-react'
import { toast, confirm } from '@/lib/feedback'
import { useAuth } from '../auth/AuthContext'

export default function DepartmentForm({ editingItem, onClose }) {
  const { user, authHeaders } = useAuth()
  const companyId = user?.company_id
  const [formData, setFormData] = useState({
    dept_name: '',
    description: ''
  })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (editingItem) {
      setFormData({
        dept_name: editingItem.dept_name,
        description: editingItem.description || ''
      })
    }
  }, [editingItem])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setLoading(true)

    try {
      const url = editingItem ? `/api/departments/${editingItem.id}` : '/api/departments'
      const method = editingItem ? 'PUT' : 'POST'
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          company_id: companyId,
          ...formData
        })
      })

      const data = await response.json()
      if (!data.success) {
        throw new Error(data.error || 'Unable to save department')
      }

      toast.success(editingItem ? 'Department updated!' : 'Department created!')
      onClose()
    } catch (error) {
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }

  const FieldLabel = ({ label, tooltip }) => (
    <Label className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
      {label}
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Info size={14} className="cursor-help text-slate-400" />
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">
            <p>{tooltip}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </Label>
  )

  return (
    <Card className="rounded-xl border-0 bg-white p-0 shadow-sm">
      <CardContent className="p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <h2 className="text-lg font-medium text-slate-950">{editingItem ? 'Edit department' : 'Create department'}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {editingItem ? 'Update the department name and description.' : 'Add a department that can be used across organization records.'}
            </p>
          </div>

          <div>
            <FieldLabel label="Department Name *" tooltip="Unique name for this department. Used throughout the system." />
            <Input
              className="h-11"
              required
              value={formData.dept_name}
              onChange={(event) => setFormData({ ...formData, dept_name: event.target.value })}
              placeholder="e.g., Production, Quality Control"
            />
          </div>

          <div>
            <FieldLabel label="Description" tooltip="Brief description of the department's responsibilities and functions." />
            <Textarea
              className="min-h-28"
              value={formData.description}
              onChange={(event) => setFormData({ ...formData, description: event.target.value })}
              placeholder="Describe the department's responsibilities"
              rows={3}
            />
          </div>

          <div className="flex flex-wrap justify-end gap-6 pt-2">
            <Button type="button" variant="outline" className="transition-all" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="transition-all">
              {loading ? 'Saving...' : (editingItem ? 'Update department' : 'Create department')}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
