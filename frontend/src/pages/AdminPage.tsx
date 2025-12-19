import { useQuery } from 'react-query';
import {
  Box,
  Typography,
  Paper,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  CircularProgress,
} from '@mui/material';
import { useState } from 'react';
import { api } from '../services/api';
import { format } from 'date-fns';

export default function AdminPage() {
  const { data: users, isLoading: usersLoading, error: usersError } = useQuery(
    'users',
    () => api.get('/users').then((res) => res.data.users || []),
    { retry: false }
  );

  const { data: arts } = useQuery('arts', () =>
    api.get('/arts').then((res) => res.data.arts || [])
  );

  const [userDialogOpen, setUserDialogOpen] = useState(false);

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Admin</Typography>
        <Button variant="contained" onClick={() => setUserDialogOpen(true)}>
          Add User
        </Button>
      </Box>

      <Grid container spacing={3}>
        {/* Users Section */}
        <Grid item xs={12}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Users
            </Typography>
            {usersLoading ? (
              <Box display="flex" justifyContent="center" p={4}>
                <CircularProgress />
              </Box>
            ) : usersError ? (
              <Box sx={{ p: 2, textAlign: 'center' }}>
                <Typography variant="body2" color="error">
                  {usersError.response?.status === 403
                    ? 'You need org_admin role to view users'
                    : 'Failed to load users'}
                </Typography>
              </Box>
            ) : (
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Email</TableCell>
                      <TableCell>Name</TableCell>
                      <TableCell>Roles</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Created</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {users && users.length > 0 ? (
                      users.map((user: any) => (
                        <TableRow key={user.id}>
                          <TableCell>{user.email}</TableCell>
                          <TableCell>
                            {user.first_name || user.last_name
                              ? `${user.first_name || ''} ${user.last_name || ''}`.trim()
                              : '-'}
                          </TableCell>
                          <TableCell>
                            {user.roles && user.roles.length > 0 ? (
                              user.roles.map((role: string) => (
                                <Chip key={role} label={role} size="small" sx={{ mr: 0.5 }} />
                              ))
                            ) : (
                              '-'
                            )}
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={user.status || 'active'}
                              size="small"
                              color={user.status === 'active' ? 'success' : 'default'}
                            />
                          </TableCell>
                          <TableCell>
                            {user.created_at
                              ? format(new Date(user.created_at), 'MMM d, yyyy')
                              : '-'}
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={5} align="center">
                          <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                            No users found
                          </Typography>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Paper>
        </Grid>

        {/* ARTs Section */}
        <Grid item xs={12}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Agile Release Trains
            </Typography>
            {arts && arts.length > 0 ? (
              <Box>
                {arts.map((art: any) => (
                  <Box key={art.id} sx={{ mb: 2, p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
                    <Typography variant="subtitle1" fontWeight="bold">
                      {art.name}
                    </Typography>
                    {art.description && (
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        {art.description}
                      </Typography>
                    )}
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                      PI Cadence: {art.pi_cadence_days || 91} days
                    </Typography>
                  </Box>
                ))}
              </Box>
            ) : (
              <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                No ARTs configured. Create one from the Dashboard.
              </Typography>
            )}
          </Paper>
        </Grid>
      </Grid>

      {/* Add User Dialog */}
      <Dialog open={userDialogOpen} onClose={() => setUserDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add User</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            User management functionality coming soon. For now, users can be created via the API.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setUserDialogOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
