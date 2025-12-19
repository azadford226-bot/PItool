import { useQuery, useMutation, useQueryClient } from 'react-query';
import {
  Box,
  Typography,
  Paper,
  Grid,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
} from '@mui/material';
import { useState } from 'react';
import { api } from '../services/api';
import { format } from 'date-fns';
import { Refresh as RefreshIcon, Add as AddIcon } from '@mui/icons-material';

export default function IntegrationsPage() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    type: 'jira',
    name: '',
    baseUrl: '',
    authType: 'token',
    token: '',
    username: '',
    password: '',
  });

  const { data: integrations, isLoading } = useQuery(
    'integrations',
    () => api.get('/integrations').then((res) => res.data.integrations || []),
    { retry: false }
  );

  const createMutation = useMutation(
    (data: any) => api.post('/integrations', data),
    {
      onSuccess: () => {
        queryClient.invalidateQueries('integrations');
        setDialogOpen(false);
        setFormData({
          type: 'jira',
          name: '',
          baseUrl: '',
          authType: 'token',
          token: '',
          username: '',
          password: '',
        });
      },
    }
  );

  const syncMutation = useMutation(
    (integrationId: string) => api.post(`/integrations/${integrationId}/sync`),
    {
      onSuccess: () => {
        queryClient.invalidateQueries('integrations');
      },
    }
  );

  const handleSubmit = () => {
    const credentials: any = {};
    if (formData.authType === 'token') {
      credentials.token = formData.token;
    } else if (formData.authType === 'basic') {
      credentials.username = formData.username;
      credentials.password = formData.password;
    }

    createMutation.mutate({
      type: formData.type,
      name: formData.name,
      baseUrl: formData.baseUrl,
      authType: formData.authType,
      credentials,
    });
  };

  const handleSync = (integrationId: string) => {
    syncMutation.mutate(integrationId);
  };

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Integrations</Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setDialogOpen(true)}
        >
          Add Integration
        </Button>
      </Box>

      {isLoading ? (
        <Box display="flex" justifyContent="center" p={4}>
          <CircularProgress />
        </Box>
      ) : integrations && integrations.length > 0 ? (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Last Sync</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {integrations.map((integration: any) => (
                <TableRow key={integration.id}>
                  <TableCell>{integration.name}</TableCell>
                  <TableCell>
                    <Chip label={integration.type.toUpperCase()} size="small" />
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={integration.status || 'active'}
                      size="small"
                      color={integration.status === 'active' ? 'success' : 'default'}
                    />
                  </TableCell>
                  <TableCell>
                    {integration.last_sync_at
                      ? format(new Date(integration.last_sync_at), 'MMM d, yyyy HH:mm')
                      : 'Never'}
                    {integration.last_sync_status && (
                      <Chip
                        label={integration.last_sync_status}
                        size="small"
                        sx={{ ml: 1 }}
                        color={
                          integration.last_sync_status === 'success'
                            ? 'success'
                            : integration.last_sync_status === 'error'
                            ? 'error'
                            : 'default'
                        }
                      />
                    )}
                  </TableCell>
                  <TableCell>
                    <IconButton
                      size="small"
                      onClick={() => handleSync(integration.id)}
                      disabled={syncMutation.isLoading}
                    >
                      <RefreshIcon />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : (
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h6" gutterBottom>
            No Integrations
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Connect your Jira or RTC instance to sync work items automatically.
          </Typography>
          <Button variant="contained" onClick={() => setDialogOpen(true)}>
            Add Your First Integration
          </Button>
        </Paper>
      )}

      {/* Add Integration Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add Integration</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <FormControl fullWidth>
              <InputLabel>Integration Type</InputLabel>
              <Select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
              >
                <MenuItem value="jira">Jira</MenuItem>
                <MenuItem value="rtc">IBM RTC/ELM</MenuItem>
              </Select>
            </FormControl>

            <TextField
              label="Name"
              fullWidth
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g., Production Jira"
            />

            <TextField
              label="Base URL"
              fullWidth
              value={formData.baseUrl}
              onChange={(e) => setFormData({ ...formData, baseUrl: e.target.value })}
              placeholder="https://your-instance.atlassian.net"
            />

            <FormControl fullWidth>
              <InputLabel>Authentication Type</InputLabel>
              <Select
                value={formData.authType}
                onChange={(e) => setFormData({ ...formData, authType: e.target.value })}
              >
                <MenuItem value="token">API Token</MenuItem>
                <MenuItem value="oauth">OAuth</MenuItem>
                <MenuItem value="basic">Basic Auth</MenuItem>
              </Select>
            </FormControl>

            {formData.authType === 'token' && (
              <TextField
                label="API Token"
                fullWidth
                type="password"
                value={formData.token}
                onChange={(e) => setFormData({ ...formData, token: e.target.value })}
              />
            )}

            {formData.authType === 'basic' && (
              <>
                <TextField
                  label="Username"
                  fullWidth
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                />
                <TextField
                  label="Password"
                  fullWidth
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                />
              </>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleSubmit}
            variant="contained"
            disabled={!formData.name || !formData.baseUrl || createMutation.isLoading}
          >
            {createMutation.isLoading ? 'Creating...' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
