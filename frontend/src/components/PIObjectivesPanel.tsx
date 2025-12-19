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
} from '@mui/material';
import { useState } from 'react';
import { api } from '../services/api';
import { Add as AddIcon, Delete as DeleteIcon } from '@mui/icons-material';

export default function PIObjectivesPanel({ piId }: { piId: string }) {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    businessValue: '',
    isStretch: false,
    confidencePercentage: '',
  });

  const { data: objectives, isLoading } = useQuery(
    ['objectives', piId],
    () => api.get('/objectives', { params: { piId } }).then((res) => res.data.objectives || []),
    { enabled: !!piId }
  );

  const createMutation = useMutation(
    (data: any) => api.post('/objectives', { ...data, piId }),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['objectives', piId]);
        queryClient.invalidateQueries(['pi', piId]);
        setDialogOpen(false);
        setFormData({ title: '', description: '', businessValue: '', isStretch: false, confidencePercentage: '' });
      },
    }
  );

  const deleteMutation = useMutation(
    (id: string) => api.delete(`/objectives/${id}`),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['objectives', piId]);
        queryClient.invalidateQueries(['pi', piId]);
      },
    }
  );

  const handleSubmit = () => {
    createMutation.mutate({
      ...formData,
      businessValue: formData.businessValue ? parseInt(formData.businessValue) : null,
      confidencePercentage: formData.confidencePercentage ? parseInt(formData.confidencePercentage) : null,
    });
  };

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h6">PI Objectives</Typography>
        <Button size="small" startIcon={<AddIcon />} onClick={() => setDialogOpen(true)}>
          Add Objective
        </Button>
      </Box>

      {isLoading ? (
        <Typography>Loading...</Typography>
      ) : objectives && objectives.length > 0 ? (
        <Grid container spacing={2}>
          {objectives.map((obj: any) => (
            <Grid item xs={12} md={6} key={obj.id}>
              <Paper sx={{ p: 2, position: 'relative' }}>
                <Box display="flex" justifyContent="space-between" alignItems="start">
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="subtitle1" fontWeight="bold">
                      {obj.title}
                      {obj.is_stretch && <Chip label="Stretch" size="small" sx={{ ml: 1 }} color="warning" />}
                    </Typography>
                    {obj.description && (
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                        {obj.description}
                      </Typography>
                    )}
                    <Box display="flex" gap={1} mt={1}>
                      {obj.business_value && (
                        <Chip label={`BV: ${obj.business_value}/10`} size="small" />
                      )}
                      {obj.confidence_percentage !== null && (
                        <Chip label={`Confidence: ${obj.confidence_percentage}%`} size="small" />
                      )}
                    </Box>
                  </Box>
                  <IconButton
                    size="small"
                    onClick={() => deleteMutation.mutate(obj.id)}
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
            No objectives defined. Add objectives to track what this PI will deliver.
          </Typography>
        </Paper>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add PI Objective</DialogTitle>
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
            <TextField
              label="Business Value (1-10)"
              type="number"
              inputProps={{ min: 1, max: 10 }}
              fullWidth
              value={formData.businessValue}
              onChange={(e) => setFormData({ ...formData, businessValue: e.target.value })}
            />
            <TextField
              label="Confidence Percentage (0-100)"
              type="number"
              inputProps={{ min: 0, max: 100 }}
              fullWidth
              value={formData.confidencePercentage}
              onChange={(e) => setFormData({ ...formData, confidencePercentage: e.target.value })}
            />
            <FormControl fullWidth>
              <InputLabel>Type</InputLabel>
              <Select
                value={formData.isStretch ? 'stretch' : 'committed'}
                onChange={(e) => setFormData({ ...formData, isStretch: e.target.value === 'stretch' })}
              >
                <MenuItem value="committed">Committed</MenuItem>
                <MenuItem value="stretch">Stretch</MenuItem>
              </Select>
            </FormControl>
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

