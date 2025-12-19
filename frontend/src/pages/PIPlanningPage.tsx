import { useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { useState } from 'react';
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
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  CircularProgress,
} from '@mui/material';
import { DragDropContext, Droppable, Draggable, DropResult } from 'react-beautiful-dnd';
import { api } from '../services/api';
import { useSocket } from '../contexts/SocketContext';
import { useEffect } from 'react';
import { Tabs, Tab } from '@mui/material';
import PIObjectivesPanel from '../components/PIObjectivesPanel';
import PIRisksPanel from '../components/PIRisksPanel';
import ConfidenceVotingPanel from '../components/ConfidenceVotingPanel';

export default function PIPlanningPage() {
  const { piId } = useParams();
  const queryClient = useQueryClient();
  const { socket } = useSocket();
  const [selectedIteration, setSelectedIteration] = useState<string | null>(null);
  const [workItemDialogOpen, setWorkItemDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'planning' | 'objectives' | 'risks' | 'confidence'>('planning');

  const { data: pi, isLoading } = useQuery(
    ['pi', piId],
    async () => {
      const piData = await api.get(`/pis/${piId}`).then((res) => res.data);
      // Fetch work items separately
      const workItems = await api
        .get('/work-items', { params: { piId } })
        .then((res) => res.data.workItems || []);
      return { ...piData, workItems };
    },
    { enabled: !!piId }
  );

  const { data: teams } = useQuery(
    ['teams'],
    () => api.get('/arts').then((res) => res.data.arts?.[0]?.teams || []),
    { enabled: !!pi }
  );

  // Join PI room for real-time updates
  useEffect(() => {
    if (socket && piId) {
      socket.emit('join:pi', piId);

      socket.on('plan:updated', (update: any) => {
        queryClient.invalidateQueries(['pi', piId]);
      });

      return () => {
        socket.emit('leave:pi', piId);
        socket.off('plan:updated');
      };
    }
  }, [socket, piId, queryClient]);

  const moveWorkItemMutation = useMutation(
    (data: { workItemId: string; iterationId: string | null; teamId?: string }) =>
      api.patch(`/work-items/${data.workItemId}`, {
        iterationId: data.iterationId,
        teamId: data.teamId,
      }),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['pi', piId]);
        if (socket) {
          socket.emit('plan:update', {
            piId,
            update: { type: 'work_item_moved' },
          });
        }
      },
    }
  );

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination) return;

    const { draggableId, destination } = result;
    const iterationId = destination.droppableId === 'backlog' ? null : destination.droppableId;

    moveWorkItemMutation.mutate({
      workItemId: draggableId,
      iterationId,
    });
  };

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" p={4}>
        <CircularProgress />
      </Box>
    );
  }

  if (!pi) {
    return (
      <Box>
        <Typography variant="h4" gutterBottom>PI not found</Typography>
        <Typography variant="body2" color="text.secondary">
          The Program Increment you're looking for doesn't exist or you don't have access to it.
        </Typography>
      </Box>
    );
  }

  const iterations = pi.iterations || [];
  const workItems = pi.workItems || [];

  if (iterations.length === 0) {
    return (
      <Box>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
          <Box>
            <Typography variant="h4">{pi.name}</Typography>
            <Typography variant="body2" color="text.secondary">
              {new Date(pi.start_date).toLocaleDateString()} - {new Date(pi.end_date).toLocaleDateString()}
            </Typography>
            <Chip label={pi.status} size="small" sx={{ mt: 1 }} />
          </Box>
        </Box>
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h6" gutterBottom>
            No Iterations Configured
          </Typography>
          <Typography variant="body2" color="text.secondary">
            This PI doesn't have any iterations yet. Iterations need to be created before you can start planning.
          </Typography>
        </Paper>
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Box>
          <Typography variant="h4">{pi.name}</Typography>
          <Typography variant="body2" color="text.secondary">
            {new Date(pi.start_date).toLocaleDateString()} - {new Date(pi.end_date).toLocaleDateString()}
          </Typography>
          <Chip label={pi.status} size="small" sx={{ mt: 1 }} />
          {pi.confidence_vote_average && (
            <Chip
              label={`Confidence: ${pi.confidence_vote_average.toFixed(1)}/5`}
              size="small"
              color="primary"
              sx={{ mt: 1, ml: 1 }}
            />
          )}
        </Box>
        <Box display="flex" gap={1}>
          <ExportMenu
            piId={piId!}
            onExport={(type) => {
              const urls: Record<string, string> = {
                'pi-plan-pdf': `/api/v1/export/pi-plan/${piId}/pdf`,
                'program-board-pdf': `/api/v1/export/program-board/${piId}/pdf`,
                'objectives-csv': `/api/v1/export/objectives/${piId}/csv`,
                'risks-csv': `/api/v1/export/risks/${piId}/csv`,
              };
              window.open(urls[type], '_blank');
            }}
          />
          <Button variant="contained" onClick={() => setWorkItemDialogOpen(true)}>
            Add Work Item
          </Button>
        </Box>
      </Box>

      <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)} sx={{ mb: 3 }}>
        <Tab label="Planning Board" value="planning" />
        <Tab label="Objectives" value="objectives" />
        <Tab label="Risks & ROAM" value="risks" />
        <Tab label="Confidence Vote" value="confidence" />
      </Tabs>

      {activeTab === 'planning' && (
        <DragDropContext onDragEnd={handleDragEnd}>
        <Grid container spacing={2}>
          {/* Backlog Column */}
          <Grid item xs={12} md={2}>
            <Paper sx={{ p: 2, minHeight: '600px' }}>
              <Typography variant="h6" gutterBottom>
                Backlog
              </Typography>
              <Droppable droppableId="backlog">
                {(provided) => (
                  <Box
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    sx={{ minHeight: '500px' }}
                  >
                    {workItems
                      .filter((wi: any) => !wi.iteration_id)
                      .map((item: any, index: number) => (
                        <Draggable key={item.id} draggableId={item.id} index={index}>
                          {(provided) => (
                            <Paper
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              sx={{ p: 1, mb: 1, cursor: 'grab' }}
                            >
                              <Typography variant="body2" fontWeight="bold">
                                {item.title}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {item.type} • {item.story_points || 0} pts
                              </Typography>
                            </Paper>
                          )}
                        </Draggable>
                      ))}
                    {provided.placeholder}
                  </Box>
                )}
              </Droppable>
            </Paper>
          </Grid>

          {/* Iteration Columns */}
          {iterations.map((iteration: any) => (
            <Grid item xs={12} md={2} key={iteration.id}>
              <Paper sx={{ p: 2, minHeight: '600px' }}>
                <Typography variant="h6" gutterBottom>
                  {iteration.name}
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block" mb={1}>
                  I{iteration.iteration_number}
                </Typography>
                <Droppable droppableId={iteration.id}>
                  {(provided) => (
                    <Box
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      sx={{ minHeight: '500px' }}
                    >
                      {workItems
                        .filter((wi: any) => wi.iteration_id === iteration.id)
                        .map((item: any, index: number) => (
                          <Draggable key={item.id} draggableId={item.id} index={index}>
                            {(provided) => (
                              <Paper
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                {...provided.dragHandleProps}
                                sx={{ p: 1, mb: 1, cursor: 'grab' }}
                              >
                                <Typography variant="body2" fontWeight="bold">
                                  {item.title}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                  {item.type} • {item.story_points || 0} pts
                                </Typography>
                              </Paper>
                            )}
                          </Draggable>
                        ))}
                      {provided.placeholder}
                    </Box>
                  )}
                </Droppable>
              </Paper>
            </Grid>
          ))}
        </Grid>
      </DragDropContext>
      )}

      {activeTab === 'objectives' && <PIObjectivesPanel piId={piId!} />}

      {activeTab === 'risks' && <PIRisksPanel piId={piId!} />}

      {activeTab === 'confidence' && <ConfidenceVotingPanel piId={piId!} />}

      {/* Work Item Dialog */}
      <WorkItemDialog
        open={workItemDialogOpen}
        onClose={() => setWorkItemDialogOpen(false)}
        piId={piId!}
      />
    </Box>
  );
}

function WorkItemDialog({
  open,
  onClose,
  piId,
}: {
  open: boolean;
  onClose: () => void;
  piId: string;
}) {
  const [formData, setFormData] = useState({
    type: 'story',
    title: '',
    description: '',
    storyPoints: '',
    teamId: '',
  });
  const queryClient = useQueryClient();

  const createMutation = useMutation(
    (data: any) => api.post('/work-items', { ...data, piId }),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['pi', piId]);
        onClose();
        setFormData({ type: 'story', title: '', description: '', storyPoints: '', teamId: '' });
      },
    }
  );

  const handleSubmit = () => {
    createMutation.mutate({
      ...formData,
      storyPoints: formData.storyPoints ? parseInt(formData.storyPoints) : null,
    });
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Create Work Item</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <FormControl fullWidth>
            <InputLabel>Type</InputLabel>
            <Select
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value })}
            >
              <MenuItem value="epic">Epic</MenuItem>
              <MenuItem value="feature">Feature</MenuItem>
              <MenuItem value="story">Story</MenuItem>
              <MenuItem value="enabler">Enabler</MenuItem>
              <MenuItem value="bug">Bug</MenuItem>
              <MenuItem value="task">Task</MenuItem>
            </Select>
          </FormControl>
          <TextField
            label="Title"
            fullWidth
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
            value={formData.storyPoints}
            onChange={(e) => setFormData({ ...formData, storyPoints: e.target.value })}
          />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button onClick={handleSubmit} variant="contained" disabled={!formData.title}>
          Create
        </Button>
      </DialogActions>
    </Dialog>
  );
}
