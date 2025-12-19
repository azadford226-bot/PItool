import { useQuery, useMutation, useQueryClient } from 'react-query';
import {
  Typography,
  Grid,
  Paper,
  Box,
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
  Link,
} from '@mui/material';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { format } from 'date-fns';
import { Add as AddIcon } from '@mui/icons-material';

export default function DashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [artDialogOpen, setArtDialogOpen] = useState(false);
  const [piDialogOpen, setPiDialogOpen] = useState(false);
  const [artFormData, setArtFormData] = useState({ name: '', description: '', piCadenceDays: '91' });
  const [piFormData, setPiFormData] = useState({
    artId: '',
    name: '',
    startDate: '',
    endDate: '',
  });

  const { data: arts, isLoading: artsLoading } = useQuery('arts', () =>
    api.get('/arts').then((res) => res.data.arts || [])
  );

  const { data: pis, isLoading: pisLoading } = useQuery('pis', () =>
    api.get('/pis').then((res) => res.data.pis || [])
  );

  const createArtMutation = useMutation(
    (data: any) => api.post('/arts', data),
    {
      onSuccess: () => {
        queryClient.invalidateQueries('arts');
        setArtDialogOpen(false);
        setArtFormData({ name: '', description: '', piCadenceDays: '91' });
      },
    }
  );

  const createPiMutation = useMutation(
    (data: any) => api.post('/pis', data),
    {
      onSuccess: () => {
        queryClient.invalidateQueries('pis');
        setPiDialogOpen(false);
        setPiFormData({ artId: '', name: '', startDate: '', endDate: '' });
      },
    }
  );

  const handleCreateArt = () => {
    createArtMutation.mutate({
      name: artFormData.name,
      description: artFormData.description,
      piCadenceDays: parseInt(artFormData.piCadenceDays),
    });
  };

  const handleCreatePi = () => {
    createPiMutation.mutate({
      artId: piFormData.artId,
      name: piFormData.name,
      startDate: piFormData.startDate,
      endDate: piFormData.endDate,
    });
  };

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Dashboard</Typography>
        <Box>
          <Button
            variant="outlined"
            startIcon={<AddIcon />}
            onClick={() => setArtDialogOpen(true)}
            sx={{ mr: 1 }}
          >
            Create ART
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setPiDialogOpen(true)}
            disabled={!arts || arts.length === 0}
          >
            Create PI
          </Button>
        </Box>
      </Box>

      <Grid container spacing={3}>
        {/* PIs Section */}
        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Program Increments
            </Typography>
            {pisLoading ? (
              <Box display="flex" justifyContent="center" p={4}>
                <CircularProgress />
              </Box>
            ) : pis && pis.length > 0 ? (
              <Box>
                {pis.map((pi: any) => (
                  <Paper
                    key={pi.id}
                    sx={{
                      p: 2,
                      mb: 2,
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 1,
                      cursor: 'pointer',
                      '&:hover': { bgcolor: 'action.hover' },
                    }}
                    onClick={() => navigate(`/pi/${pi.id}`)}
                  >
                    <Box display="flex" justifyContent="space-between" alignItems="start">
                      <Box>
                        <Typography variant="subtitle1" fontWeight="bold">
                          {pi.name}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {pi.art_name} • {format(new Date(pi.start_date), 'MMM d')} -{' '}
                          {format(new Date(pi.end_date), 'MMM d, yyyy')}
                        </Typography>
                      </Box>
                      <Box>
                        <Chip label={pi.status} size="small" sx={{ mr: 1 }} />
                        <Button
                          size="small"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/program-board/${pi.id}`);
                          }}
                        >
                          View Board
                        </Button>
                      </Box>
                    </Box>
                  </Paper>
                ))}
              </Box>
            ) : (
              <Box sx={{ textAlign: 'center', py: 4 }}>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  No Program Increments yet. Create your first PI to get started.
                </Typography>
                <Button
                  variant="contained"
                  onClick={() => setPiDialogOpen(true)}
                  disabled={!arts || arts.length === 0}
                >
                  Create PI
                </Button>
              </Box>
            )}
          </Paper>
        </Grid>

        {/* ARTs Section */}
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Agile Release Trains
            </Typography>
            {artsLoading ? (
              <Box display="flex" justifyContent="center" p={4}>
                <CircularProgress />
              </Box>
            ) : arts && arts.length > 0 ? (
              <Box>
                {arts.map((art: any) => (
                  <Box
                    key={art.id}
                    sx={{
                      mb: 2,
                      p: 2,
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 1,
                    }}
                  >
                    <Typography variant="subtitle2" fontWeight="bold">
                      {art.name}
                    </Typography>
                    {art.description && (
                      <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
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
              <Box sx={{ textAlign: 'center', py: 2 }}>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  No ARTs configured. Create one to get started.
                </Typography>
                <Button variant="outlined" size="small" onClick={() => setArtDialogOpen(true)}>
                  Create ART
                </Button>
              </Box>
            )}
          </Paper>
        </Grid>
      </Grid>

      {/* Create ART Dialog */}
      <Dialog open={artDialogOpen} onClose={() => setArtDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create Agile Release Train</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField
              label="Name"
              fullWidth
              value={artFormData.name}
              onChange={(e) => setArtFormData({ ...artFormData, name: e.target.value })}
              placeholder="e.g., Platform ART"
            />
            <TextField
              label="Description"
              fullWidth
              multiline
              rows={3}
              value={artFormData.description}
              onChange={(e) => setArtFormData({ ...artFormData, description: e.target.value })}
            />
            <TextField
              label="PI Cadence (days)"
              type="number"
              fullWidth
              value={artFormData.piCadenceDays}
              onChange={(e) => setArtFormData({ ...artFormData, piCadenceDays: e.target.value })}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setArtDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleCreateArt}
            variant="contained"
            disabled={!artFormData.name || createArtMutation.isLoading}
          >
            {createArtMutation.isLoading ? 'Creating...' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Create PI Dialog */}
      <Dialog open={piDialogOpen} onClose={() => setPiDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create Program Increment</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <FormControl fullWidth>
              <InputLabel>ART</InputLabel>
              <Select
                value={piFormData.artId}
                onChange={(e) => setPiFormData({ ...piFormData, artId: e.target.value })}
              >
                {arts?.map((art: any) => (
                  <MenuItem key={art.id} value={art.id}>
                    {art.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              label="Name"
              fullWidth
              value={piFormData.name}
              onChange={(e) => setPiFormData({ ...piFormData, name: e.target.value })}
              placeholder="e.g., PI 1"
            />
            <TextField
              label="Start Date"
              type="date"
              fullWidth
              InputLabelProps={{ shrink: true }}
              value={piFormData.startDate}
              onChange={(e) => setPiFormData({ ...piFormData, startDate: e.target.value })}
            />
            <TextField
              label="End Date"
              type="date"
              fullWidth
              InputLabelProps={{ shrink: true }}
              value={piFormData.endDate}
              onChange={(e) => setPiFormData({ ...piFormData, endDate: e.target.value })}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPiDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleCreatePi}
            variant="contained"
            disabled={!piFormData.artId || !piFormData.name || !piFormData.startDate || !piFormData.endDate || createPiMutation.isLoading}
          >
            {createPiMutation.isLoading ? 'Creating...' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
