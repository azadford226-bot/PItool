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
  RadioGroup,
  FormControlLabel,
  Radio,
  FormControl,
  FormLabel,
  Chip,
  Grid,
  LinearProgress,
} from '@mui/material';
import { useState } from 'react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

export default function ConfidenceVotingPanel({ piId }: { piId: string }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [vote, setVote] = useState('3');
  const [comment, setComment] = useState('');

  const { data: pi } = useQuery(
    ['pi', piId],
    () => api.get(`/pis/${piId}`).then((res) => res.data),
    { enabled: !!piId }
  );

  const voteMutation = useMutation(
    (data: any) => api.post(`/pis/${piId}/confidence-vote`, data),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['pi', piId]);
        setDialogOpen(false);
        setVote('3');
        setComment('');
      },
    }
  );

  const handleSubmit = () => {
    voteMutation.mutate({
      vote: parseInt(vote),
      comment: comment || null,
    });
  };

  const average = pi?.confidence_vote_average || 0;
  const count = pi?.confidence_vote_count || 0;

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Box>
          <Typography variant="h6">Confidence Vote</Typography>
          <Typography variant="body2" color="text.secondary">
            Vote on your confidence level for this PI plan (1 = Low, 5 = High)
          </Typography>
        </Box>
        <Button variant="contained" onClick={() => setDialogOpen(true)}>
          Submit Vote
        </Button>
      </Box>

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Overall Confidence
            </Typography>
            <Box display="flex" alignItems="center" gap={2} mb={2}>
              <Typography variant="h3">{average.toFixed(1)}</Typography>
              <Typography variant="body2" color="text.secondary">
                / 5.0
              </Typography>
            </Box>
            <LinearProgress
              variant="determinate"
              value={(average / 5) * 100}
              sx={{ height: 10, borderRadius: 5, mb: 2 }}
            />
            <Typography variant="body2" color="text.secondary">
              Based on {count} {count === 1 ? 'vote' : 'votes'}
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Confidence Levels
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {[5, 4, 3, 2, 1].map((level) => {
                const label =
                  level === 5
                    ? 'Very High'
                    : level === 4
                    ? 'High'
                    : level === 3
                    ? 'Medium'
                    : level === 2
                    ? 'Low'
                    : 'Very Low';
                return (
                  <Box key={level} display="flex" alignItems="center" gap={2}>
                    <Chip label={level} size="small" />
                    <Typography variant="body2" sx={{ minWidth: 80 }}>
                      {label}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          </Paper>
        </Grid>
      </Grid>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Submit Confidence Vote</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, pt: 1 }}>
            <FormControl>
              <FormLabel>Confidence Level</FormLabel>
              <RadioGroup value={vote} onChange={(e) => setVote(e.target.value)}>
                <FormControlLabel value="5" control={<Radio />} label="5 - Very High Confidence" />
                <FormControlLabel value="4" control={<Radio />} label="4 - High Confidence" />
                <FormControlLabel value="3" control={<Radio />} label="3 - Medium Confidence" />
                <FormControlLabel value="2" control={<Radio />} label="2 - Low Confidence" />
                <FormControlLabel value="1" control={<Radio />} label="1 - Very Low Confidence" />
              </RadioGroup>
            </FormControl>
            <TextField
              label="Comment (Optional)"
              fullWidth
              multiline
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Add any comments about your confidence level..."
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained" disabled={voteMutation.isLoading}>
            {voteMutation.isLoading ? 'Submitting...' : 'Submit Vote'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

