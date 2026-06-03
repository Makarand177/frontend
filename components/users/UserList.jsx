'use client'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Pencil, RefreshCw, UserPlus } from 'lucide-react'
import UserForm from './UserForm'
import { useAuth } from '../auth/AuthContext'
import { getAllowedSectionTitles } from '@/lib/module-access'
import { toast, confirm } from '@/lib/feedback'

export default function UserList() {
  const { user, authHeaders } = useAuth()
  const companyId = user?.company_id
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingItem, setEditingItem] = useState(null)

  useEffect(() => {
    if (user) {
      fetchUsers()
    }
  }, [user])

  const fetchUsers = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/users?company_id=${companyId}`, { headers: authHeaders })
      const data = await response.json()
      if (data.success) {
        setUsers(data.data || [])
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error(`Error fetching users: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  const handleFormClose = () => {
    setShowForm(false)
    setEditingItem(null)
    fetchUsers()
  }

  if (showForm) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <p className="text-sm text-muted-foreground">Organization</p>
          <h1 className="text-2xl font-semibold text-slate-950">{editingItem ? 'Edit user' : 'Create user'}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {editingItem ? 'Edit module access and account details.' : 'Create a user account and assign available module access.'}
          </p>
        </div>

        <UserForm editingItem={editingItem} onClose={handleFormClose} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Organization</p>
            <h1 className="text-2xl font-semibold text-slate-950">Users</h1>
            <p className="mt-2 text-sm text-muted-foreground">Manage user accounts, roles, and module permissions.</p>
          </div>
          <div className="flex flex-wrap gap-6">
            <Button onClick={fetchUsers} variant="outline" disabled={loading} className="transition-all">
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              Refresh
            </Button>
            <Button onClick={() => { setEditingItem(null); setShowForm(true) }} className="transition-all">
              New user
            </Button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl bg-white p-6 text-center shadow-sm">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-gray-100 border-t-blue-600"></div>
          <p className="mt-6 text-sm text-muted-foreground">Loading users...</p>
        </div>
      ) : users.length > 0 ? (
        <div className="overflow-hidden rounded-xl bg-white p-6 shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="border-0 bg-gray-50 hover:bg-gray-50">
                <TableHead className="text-sm text-muted-foreground">Name</TableHead>
                <TableHead className="text-sm text-muted-foreground">Username</TableHead>
                <TableHead className="text-sm text-muted-foreground">Email</TableHead>
                <TableHead className="text-sm text-muted-foreground">Module access</TableHead>
                <TableHead className="text-sm text-muted-foreground">Role</TableHead>
                <TableHead className="text-sm text-muted-foreground">Status</TableHead>
                <TableHead className="text-right text-sm text-muted-foreground">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-gray-100">
              {users.map((row) => (
                <TableRow key={row.id} className="border-0 hover:bg-gray-50">
                  <TableCell className="font-medium text-slate-950">{row.first_name} {row.last_name}</TableCell>
                  <TableCell className="font-mono text-sm text-slate-700">{row.username}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{row.email}</TableCell>
                  <TableCell>
                    {row.is_super_admin ? (
                      <Badge className="border-0 bg-green-50 text-green-600 hover:bg-green-50">All modules</Badge>
                    ) : getAllowedSectionTitles(row.allowed_module_keys || []).length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {getAllowedSectionTitles(row.allowed_module_keys || []).map((sectionTitle) => (
                          <Badge key={`${row.id}-${sectionTitle}`} variant="secondary" className="border-0 bg-gray-100 text-slate-700">
                            {sectionTitle}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-sm text-muted-foreground">No module access</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge className={`border-0 ${row.is_super_admin ? 'bg-blue-50 text-blue-600' : 'bg-gray-100 text-slate-700'}`}>
                      {row.is_super_admin ? 'Super Admin' : 'User'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge className={`border-0 ${row.is_active ? 'bg-green-50 text-green-600' : 'bg-gray-100 text-slate-700'}`}>
                      {row.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" className="transition-all" onClick={() => { setEditingItem(row); setShowForm(true) }}>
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
          <UserPlus className="mx-auto h-12 w-12 text-blue-600" />
          <h2 className="mt-6 text-lg font-medium text-slate-950">No users yet</h2>
          <p className="mt-2 text-sm text-muted-foreground">Create your first user and assign module access.</p>
          <Button onClick={() => { setEditingItem(null); setShowForm(true) }} className="mt-6 transition-all">
            New user
          </Button>
        </div>
      )}
    </div>
  )
}
