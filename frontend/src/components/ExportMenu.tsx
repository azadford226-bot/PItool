import { Menu, MenuItem, IconButton, ListItemIcon, ListItemText } from '@mui/material';
import { Download as DownloadIcon, PictureAsPdf, TableChart, Slideshow } from '@mui/icons-material';
import { useState } from 'react';

export default function ExportMenu({ piId, onExport }: { piId: string; onExport: (type: string) => void }) {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleExport = (type: string) => {
    onExport(type);
    handleClose();
  };

  return (
    <>
      <IconButton onClick={handleClick}>
        <DownloadIcon />
      </IconButton>
      <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={handleClose}>
        <MenuItem onClick={() => handleExport('pi-plan-pdf')}>
          <ListItemIcon>
            <PictureAsPdf fontSize="small" />
          </ListItemIcon>
          <ListItemText>Export PI Plan (PDF)</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => handleExport('program-board-pdf')}>
          <ListItemIcon>
            <PictureAsPdf fontSize="small" />
          </ListItemIcon>
          <ListItemText>Export Program Board (PDF)</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => handleExport('objectives-csv')}>
          <ListItemIcon>
            <TableChart fontSize="small" />
          </ListItemIcon>
          <ListItemText>Export Objectives (CSV)</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => handleExport('risks-csv')}>
          <ListItemIcon>
            <TableChart fontSize="small" />
          </ListItemIcon>
          <ListItemText>Export Risks (CSV)</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
}

