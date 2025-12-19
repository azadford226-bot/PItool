import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { useState } from 'react';
import {
  Box,
  Typography,
  Paper,
  Grid,
  Button,
  Chip,
  CircularProgress,
  LinearProgress,
  Card,
  CardContent,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import { api } from '../services/api';
import { format } from 'date-fns';
import { Add as AddIcon } from '@mui/icons-material';

export default function SprintPlanningPage() {
  const { iterationId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [workItemDialogOpen, setWorkItemDialogOpen] = useState(false);

  const { data: sprint, isLoading } = useQuery(
    ['sprint', iterationId],
    () => api.get(`/sprints/${iterationId}`).then((res) => res.data),
    { enabled: !!iterationId }
  );

  const addWorkItemMutation = useMutation(
    (data: any) => api.post('/work-items', { ...data, iterationId }),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['sprint', iterationId]);
        setWorkItemDialogOpen(false);
      },
    }
  );

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" p={4}>
        <CircularProgress />
      </Box>
    );
  }

  if (!sprint) {
    return <Typography>Sprint not found</Typography>;
  }

  const workItems = sprint.workItems || [];
  const totalPoints = workItems.reduce((sum: number, item: any) => sum + (item.story_points || 0), 0);
  const capacity = sprint.capacity?.total || 0;
  const capacityUsed = workItems.reduce(
    (sum: number, item: any) => sum + (item.effort_hours || 0),
    0
  );

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Box>
          <Typography variant="h4">{sprint.name}</Typography>
          <Typography variant="body2" color="text.secondary">
            {format(new Date(sprint.start_date), 'MMM d')} -{' '}
            {format(new Date(sprint.end_date), 'MMM d, yyyy')}
          </Typography>
        </Box>
        <Box display="flex" gap={1}>
          <Button variant="outlined" startIcon={<AddIcon />} onClick={() => setWorkItemDialogOpen(true)}>
            Add Work Item
          </Button>
          <Button variant="contained">Commit Sprint</Button>
        </Box>
      </Box>

      <Grid container spacing={3}>
        {/* Capacity Overview */}
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Capacity
              </Typography>
              <Typography variant="h4">{capacityUsed.toFixed(1)}h</Typography>
              <Typography variant="body2" color="text.secondary">
                of {capacity.toFixed(1)}h available
              </Typography>
              <LinearProgress
                variant="determinate"
                value={(capacityUsed / capacity) * 100}
                sx={{ mt: 2 }}
              />
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Story Points
              </Typography>
              <Typography variant="h4">{totalPoints}</Typography>
              <Typography variant="body2" color="text.secondary">
                Committed
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Work Items
              </Typography>
              <Typography variant="h4">{workItems.length}</Typography>
              <Typography variant="body2" color="text.secondary">
                In Sprint
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        {/* Sprint Backlog */}
        <Grid item xs={12}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Sprint Backlog
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 2 }}>
              {workItems.map((item: any) => (
                <Paper key={item.id} sx={{ p: 2 }}>
                  <Box display="flex" justifyContent="space-between" alignItems="start">
                    <Box>
                      <Typography variant="body1" fontWeight="bold">
                        {item.title}
                      </Typography>
                      {item.description && (
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                          {item.description}
                        </Typography>
                      )}
                    </Box>
                    <Box display="flex" gap={1} alignItems="center">
                      <Chip label={item.type} size="small" />
                      {item.story_points && (
                        <Chip label={`${item.story_points} pts`} size="small" color="primary" />
                      )}
                      {item.effort_hours && (
                        <Chip label={`${item.effort_hours}h`} size="small" />
                      )}
                      <Chip label={item.status} size="small" variant="outlined" />
                    </Box>
                  </Box>
                </Paper>
              ))}
              {workItems.length === 0 && (
                <Typography variant="body2" color="text.secondary" align="center" py={4}>
                  No work items in this sprint
                </Typography>
              )}
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {/* Add Work Item Dialog */}
      <Dialog open={workItemDialogOpen} onClose={() => setWorkItemDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add Work Item to Sprint</DialogTitle>
        <DialogContent>
          <AddWorkItemForm
            onSubmit={(data) => {
              addWorkItemMutation.mutate({ ...data, iterationId });
            }}
            onCancel={() => setWorkItemDialogOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </Box>
  );
}

function AddWorkItemForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (data: any) => void;
  onCancel: () => void;
}) {
  const [formData, setFormData] = useState({
    type: 'story',
    title: '',
    description: '',
    storyPoints: '',
    effortHours: '',
  });

  const handleSubmit = () => {
    onSubmit({
      ...formData,
      storyPoints: formData.storyPoints ? parseInt(formData.storyPoints) : null,
      effortHours: formData.effortHours ? parseFloat(formData.effortHours) : null,
    });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
      <FormControl fullWidth>
        <InputLabel>Type</InputLabel>
        <Select
          value={formData.type}
          onChange={(e) => setFormData({ ...formData, type: e.target.value })}
        >
          <MenuItem value="story">Story</MenuItem>
          <MenuItem value="bug">Bug</MenuItem>
          <MenuItem value="task">Task</MenuItem>
          <MenuItem value="enabler">Enabler</MenuItem>
        </Select>
      </FormControl>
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
        label="Story Points"
        type="number"
        fullWidth
        value={formData.storyPoints}
        onChange={(e) => setFormData({ ...formData, storyPoints: e.target.value })}
      />
      <TextField
        label="Effort Hours"
        type="number"
        fullWidth
        value={formData.effortHours}
        onChange={(e) => setFormData({ ...formData, effortHours: e.target.value })}
      />
      <DialogActions>
        <Button onClick={onCancel}>Cancel</Button>
        <Button onClick={handleSubmit} variant="contained" disabled={!formData.title}>
          Add
        </Button>
      </DialogActions>
    </Box>
  );
}
