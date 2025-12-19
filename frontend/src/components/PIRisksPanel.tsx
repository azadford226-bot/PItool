import { useQuery, useMutation, useQueryClient } from 'react-query';
import {
  Box,
  Typography,
  Paper,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  IconButton,
  Grid,
  Tabs,
  Tab,
} from '@mui/material';
import { useState } from 'react';
import { api } from '../services/api';
import { Add as AddIcon, Delete as DeleteIcon } from '@mui/icons-material';

const ROAM_STATES = ['resolve', 'own', 'accept', 'mitigate'];
const ROAM_COLORS: Record<string, 'success' | 'warning' | 'error' | 'info'> = {
  resolve: 'success',
  own: 'info',
  accept: 'warning',
  mitigate: 'error',
};

export default function PIRisksPanel({ piId }: { piId: string }) {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedRoam, setSelectedRoam] = useState<string>('open');
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    roamState: 'mitigate',
    impact: 'medium',
    probability: 'medium',
    dueDate: '',
  });

  const { data: risks, isLoading } = useQuery(
    ['risks', piId],
    () => api.get('/risks', { params: { piId } }).then((res) => res.data.risks || []),
    { enabled: !!piId }
  );

  const createMutation = useMutation(
    (data: any) => api.post('/risks', { ...data, piId }),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['risks', piId]);
        setDialogOpen(false);
        setFormData({ title: '', description: '', roamState: 'mitigate', impact: 'medium', probability: 'medium', dueDate: '' });
      },
    }
  );

  const updateMutation = useMutation(
    ({ id, data }: { id: string; data: any }) => api.patch(`/risks/${id}`, data),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['risks', piId]);
      },
    }
  );

  const deleteMutation = useMutation(
    (id: string) => api.delete(`/risks/${id}`),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['risks', piId]);
      },
    }
  );

  const handleSubmit = () => {
    createMutation.mutate({
      ...formData,
      dueDate: formData.dueDate || null,
    });
  };

  const filteredRisks = risks?.filter((risk: any) => {
    if (selectedRoam === 'open') return risk.status === 'open';
    return risk.roam_state === selectedRoam;
  }) || [];

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h6">Risks & ROAM</Typography>
        <Button size="small" startIcon={<AddIcon />} onClick={() => setDialogOpen(true)}>
          Add Risk
        </Button>
      </Box>

      <Tabs value={selectedRoam} onChange={(_, v) => setSelectedRoam(v)} sx={{ mb: 2 }}>
        <Tab label="All Open" value="open" />
        {ROAM_STATES.map((state) => (
          <Tab key={state} label={state.charAt(0).toUpperCase() + state.slice(1)} value={state} />
        ))}
      </Tabs>

      {isLoading ? (
        <Typography>Loading...</Typography>
      ) : filteredRisks.length > 0 ? (
        <Grid container spacing={2}>
          {filteredRisks.map((risk: any) => (
            <Grid item xs={12} md={6} key={risk.id}>
              <Paper sx={{ p: 2, position: 'relative' }}>
                <Box display="flex" justifyContent="space-between" alignItems="start">
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="subtitle1" fontWeight="bold">
                      {risk.title}
                    </Typography>
                    {risk.description && (
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                        {risk.description}
                      </Typography>
                    )}
                    <Box display="flex" gap={1} mt={1} flexWrap="wrap">
                      <Chip
                        label={risk.roam_state}
                        size="small"
                        color={ROAM_COLORS[risk.roam_state] || 'default'}
                      />
                      {risk.impact && <Chip label={`Impact: ${risk.impact}`} size="small" />}
                      {risk.probability && <Chip label={`Probability: ${risk.probability}`} size="small" />}
                      {risk.status && <Chip label={risk.status} size="small" variant="outlined" />}
                    </Box>
                    {risk.due_date && (
                      <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                        Due: {new Date(risk.due_date).toLocaleDateString()}
                      </Typography>
                    )}
                  </Box>
                  <IconButton
                    size="small"
                    onClick={() => deleteMutation.mutate(risk.id)}
                    disabled={deleteMutation.isLoading}
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Box>
              </Paper>
            </Grid>
          ))}
        </Grid>
      ) : (
        <Paper sx={{ p: 3, textAlign: 'center' }}>
          <Typography variant="body2" color="text.secondary">
            No risks found. Add risks to track potential issues and their ROAM status.
          </Typography>
        </Paper>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add Risk</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField
              label="Title"
              fullWidth
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            />
            <TextField
              label="Description"
              fullWidth
              multiline
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
            <FormControl fullWidth>
              <InputLabel>ROAM State</InputLabel>
              <Select
                value={formData.roamState}
                onChange={(e) => setFormData({ ...formData, roamState: e.target.value })}
              >
                <MenuItem value="resolve">Resolve</MenuItem>
                <MenuItem value="own">Own</MenuItem>
                <MenuItem value="accept">Accept</MenuItem>
                <MenuItem value="mitigate">Mitigate</MenuItem>
              </Select>
            </FormControl>
            <FormControl fullWidth>
              <InputLabel>Impact</InputLabel>
              <Select
                value={formData.impact}
                onChange={(e) => setFormData({ ...formData, impact: e.target.value })}
              >
                <MenuItem value="high">High</MenuItem>
                <MenuItem value="medium">Medium</MenuItem>
                <MenuItem value="low">Low</MenuItem>
              </Select>
            </FormControl>
            <FormControl fullWidth>
              <InputLabel>Probability</InputLabel>
              <Select
                value={formData.probability}
                onChange={(e) => setFormData({ ...formData, probability: e.target.value })}
              >
                <MenuItem value="high">High</MenuItem>
                <MenuItem value="medium">Medium</MenuItem>
                <MenuItem value="low">Low</MenuItem>
              </Select>
            </FormControl>
            <TextField
              label="Due Date"
              type="date"
              fullWidth
              InputLabelProps={{ shrink: true }}
              value={formData.dueDate}
              onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleSubmit}
            variant="contained"
            disabled={!formData.title || createMutation.isLoading}
          >
            {createMutation.isLoading ? 'Creating...' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

