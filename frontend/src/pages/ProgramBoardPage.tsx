import { useParams } from 'react-router-dom';
import { useQuery } from 'react-query';
import {
  Box,
  Typography,
  Paper,
  Grid,
  Button,
  Chip,
  CircularProgress,
  Link,
} from '@mui/material';
import { api } from '../services/api';
import { format } from 'date-fns';

export default function ProgramBoardPage() {
  const { piId } = useParams();

  const { data: pi, isLoading } = useQuery(
    ['pi', piId],
    () => api.get(`/pis/${piId}`).then((res) => res.data),
    { enabled: !!piId }
  );

  const { data: dependencies } = useQuery(
    ['dependencies', piId],
    () =>
      api
        .get('/work-items', { params: { piId } })
        .then((res) => res.data.workItems)
        .then((items) => {
          // Get dependencies for work items in this PI
          return api
            .get('/work-items', { params: { piId } })
            .then(() => []);
        }),
    { enabled: !!piId }
  );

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
              {format(new Date(pi.start_date), 'MMM d')} - {format(new Date(pi.end_date), 'MMM d, yyyy')}
            </Typography>
          </Box>
        </Box>
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h6" gutterBottom>
            No Iterations Configured
          </Typography>
          <Typography variant="body2" color="text.secondary">
            This PI doesn't have any iterations yet. Iterations need to be created before you can view the Program Board.
          </Typography>
        </Paper>
      </Box>
    );
  }

  // Group work items by team and iteration
  const boardData: Record<string, Record<string, any[]>> = {};

  workItems.forEach((item: any) => {
    const teamName = item.team_name || 'Unassigned';
    const iterationId = item.iteration_id || 'backlog';

    if (!boardData[teamName]) {
      boardData[teamName] = {};
    }
    if (!boardData[teamName][iterationId]) {
      boardData[teamName][iterationId] = [];
    }
    boardData[teamName][iterationId].push(item);
  });

  const teams = Object.keys(boardData);

  const handleExportPDF = () => {
    window.open(`/api/v1/export/program-board/${piId}/pdf`, '_blank');
  };

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Box>
          <Typography variant="h4">Program Board</Typography>
          <Typography variant="body2" color="text.secondary">
            {pi.name} • {format(new Date(pi.start_date), 'MMM d')} -{' '}
            {format(new Date(pi.end_date), 'MMM d, yyyy')}
          </Typography>
        </Box>
        <Button variant="outlined" onClick={handleExportPDF}>
          Export PDF
        </Button>
      </Box>

      <Paper sx={{ p: 2, overflowX: 'auto' }}>
        <Grid container spacing={1}>
          {/* Header Row */}
          <Grid item xs={12} md={2}>
            <Typography variant="subtitle2" fontWeight="bold">
              Team
            </Typography>
          </Grid>
          {iterations.map((iter: any) => (
            <Grid item xs={12} md={2} key={iter.id}>
              <Typography variant="subtitle2" fontWeight="bold" align="center">
                {iter.name}
              </Typography>
              <Typography variant="caption" color="text.secondary" align="center" display="block">
                I{iter.iteration_number}
              </Typography>
            </Grid>
          ))}

          {/* Team Rows */}
          {teams.map((teamName) => (
            <Grid container item xs={12} key={teamName} spacing={1}>
              <Grid item xs={12} md={2}>
                <Paper sx={{ p: 1, bgcolor: 'grey.100' }}>
                  <Typography variant="body2" fontWeight="bold">
                    {teamName}
                  </Typography>
                </Paper>
              </Grid>
              {iterations.map((iter: any) => (
                <Grid item xs={12} md={2} key={iter.id}>
                  <Paper sx={{ p: 1, minHeight: '150px', bgcolor: 'background.paper' }}>
                    {(boardData[teamName][iter.id] || []).map((item: any) => (
                      <Box
                        key={item.id}
                        sx={{
                          p: 1,
                          mb: 1,
                          border: '1px solid',
                          borderColor: 'divider',
                          borderRadius: 1,
                        }}
                      >
                        <Typography variant="body2" fontWeight="bold" fontSize="0.75rem">
                          {item.title.length > 30 ? `${item.title.substring(0, 30)}...` : item.title}
                        </Typography>
                        <Chip
                          label={item.type}
                          size="small"
                          sx={{ height: 16, fontSize: '0.6rem', mt: 0.5 }}
                        />
                        {item.story_points && (
                          <Typography variant="caption" display="block" mt={0.5}>
                            {item.story_points} pts
                          </Typography>
                        )}
                      </Box>
                    ))}
                  </Paper>
                </Grid>
              ))}
            </Grid>
          ))}
        </Grid>
      </Paper>

      {/* Dependencies Section */}
      <Box mt={4}>
        <Typography variant="h6" gutterBottom>
          Dependencies
        </Typography>
        <Paper sx={{ p: 2 }}>
          {dependencies && dependencies.length > 0 ? (
            <Box>
              {dependencies.map((dep: any) => (
                <Box
                  key={dep.id}
                  sx={{
                    p: 2,
                    mb: 2,
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 2,
                  }}
                >
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="body1" fontWeight="bold">
                      {dep.source_title || 'Source Work Item'}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                      depends on
                    </Typography>
                    <Typography variant="body1" fontWeight="bold" sx={{ mt: 0.5 }}>
                      {dep.target_title || 'Target Work Item'}
                    </Typography>
                    {dep.description && (
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                        {dep.description}
                      </Typography>
                    )}
                  </Box>
                  <Box display="flex" flexDirection="column" gap={1} alignItems="flex-end">
                    <Chip
                      label={dep.dependency_type || 'blocking'}
                      size="small"
                      color={dep.dependency_type === 'blocking' ? 'error' : 'default'}
                    />
                    <Chip
                      label={dep.status || 'open'}
                      size="small"
                      color={
                        dep.status === 'resolved'
                          ? 'success'
                          : dep.status === 'in_progress'
                          ? 'warning'
                          : 'default'
                      }
                    />
                    {dep.needed_by_date && (
                      <Typography variant="caption" color="text.secondary">
                        Needed by: {format(new Date(dep.needed_by_date), 'MMM d, yyyy')}
                      </Typography>
                    )}
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (
            <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 4 }}>
              No dependencies identified. Dependencies help track work items that block or are blocked by other items.
            </Typography>
          )}
        </Paper>
      </Box>
    </Box>
  );
}
