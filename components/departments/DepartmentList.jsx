'use client'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ArrowLeft, Building2, Pencil, RefreshCw } from 'lucide-react'
import DepartmentForm from './DepartmentForm'
import { toast, confirm } from '@/lib/feedback'
import { useAuth } from '../auth/AuthContext'

export default function DepartmentList() {
  const { user, authHeaders } = useAuth()
  const companyId = user?.company_id
  const [departments, setDepartments] = useState([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingItem, setEditingItem] = useState(null)

  useEffect(() => {
    if (user) {
      fetchDepartments()
    }
  }, [user])

  const fetchDepartments = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/departments?company_id=${companyId}`, { headers: authHeaders })
      const data = await response.json()
      if (data.success) {
        setDepartments(data.data || [])
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error(`Error fetching departments: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  const handleFormClose = () => {
    setShowForm(false)
    setEditingItem(null)
    fetchDepartments()
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Organization</p>
            <h1 className="text-2xl font-semibold text-slate-950">Departments</h1>
            <p className="mt-2 text-sm text-muted-foreground">Manage department names used across users, HR, and internal workflows.</p>
          </div>
          <div className="flex flex-wrap gap-6">
            {showForm ? (
              <Button onClick={handleFormClose} variant="outline" className="transition-all">
                <ArrowLeft size={16} />
                Back
              </Button>
            ) : (
              <>
                <Button onClick={fetchDepartments} variant="outline" disabled={loading} className="transition-all">
                  <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                  Refresh
                </Button>
                <Button onClick={() => { setEditingItem(null); setShowForm(true) }} className="transition-all">
                  New department
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {showForm && <DepartmentForm editingItem={editingItem} onClose={handleFormClose} />}

      {loading ? (
        <div className="rounded-xl bg-white p-6 text-center shadow-sm">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-gray-100 border-t-blue-600"></div>
          <p className="mt-6 text-sm text-muted-foreground">Loading departments...</p>
        </div>
      ) : departments.length > 0 ? (
        <div className="overflow-hidden rounded-xl bg-white p-6 shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="border-0 bg-gray-50 hover:bg-gray-50">
                <TableHead className="text-sm text-muted-foreground">Code</TableHead>
                <TableHead className="text-sm text-muted-foreground">Department name</TableHead>
                <TableHead className="text-sm text-muted-foreground">Description</TableHead>
                <TableHead className="text-sm text-muted-foreground">Status</TableHead>
                <TableHead className="text-sm text-muted-foreground">Created</TableHead>
                <TableHead className="text-right text-sm text-muted-foreground">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-gray-100">
              {departments.map((department) => (
                <TableRow key={department.id} className="border-0 hover:bg-gray-50">
                  <TableCell className="font-mono text-sm text-slate-700">{department.dept_code}</TableCell>
                  <TableCell className="font-medium text-slate-950">{department.dept_name}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{department.description || '-'}</TableCell>
                  <TableCell>
                    <Badge className={`border-0 ${department.is_active ? 'bg-green-50 text-green-600' : 'bg-gray-100 text-slate-700'}`}>
                      {department.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{new Date(department.created_at).toLocaleDateString()}</TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" className="transition-all" onClick={() => { setEditingItem(department); setShowForm(true) }}>
                      <Pencil size={16} />
                      Edit
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="rounded-xl bg-white p-6 text-center shadow-sm">
          <Building2 className="mx-auto h-12 w-12 text-blue-600" />
          <h2 className="mt-6 text-lg font-medium text-slate-950">No departments yet</h2>
          <p className="mt-2 text-sm text-muted-foreground">Create your first department to organize users and workflows.</p>
          <Button onClick={() => { setEditingItem(null); setShowForm(true) }} className="mt-6 transition-all">
            New department
          </Button>
        </div>
      )}
    </div>
  )
}
