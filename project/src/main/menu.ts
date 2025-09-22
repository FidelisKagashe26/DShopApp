import { Menu, shell, dialog, app } from 'electron';

export function createApplicationMenu(): Menu {
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: 'File',
      submenu: [
        {
          label: 'New Sale',
          accelerator: 'CmdOrCtrl+N',
          click: () => {
            // Send event to renderer
          }
        },
        { type: 'separator' },
        {
          label: 'Backup Database',
          click: async () => {
            const result = await dialog.showSaveDialog({
              defaultPath: `pos-backup-${new Date().toISOString().split('T')[0]}.db`,
              filters: [
                { name: 'Database Files', extensions: ['db'] }
              ]
            });

            if (!result.canceled && result.filePath) {
              // Trigger backup
            }
          }
        },
        {
          label: 'Restore Database',
          click: async () => {
            const result = await dialog.showOpenDialog({
              filters: [
                { name: 'Database Files', extensions: ['db'] }
              ]
            });

            if (!result.canceled && result.filePaths[0]) {
              // Trigger restore
            }
          }
        },
        { type: 'separator' },
        {
          label: 'Exit',
          accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Ctrl+Q',
          click: () => {
            app.quit();
          }
        }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'POS',
      submenu: [
        {
          label: 'New Sale (F1)',
          accelerator: 'F1',
          click: () => {
            // Navigate to POS
          }
        },
        {
          label: 'Search Products (F2)',
          accelerator: 'F2',
          click: () => {
            // Focus product search
          }
        },
        {
          label: 'Process Payment (F5)',
          accelerator: 'F5',
          click: () => {
            // Open payment dialog
          }
        }
      ]
    },
    {
      label: 'Reports',
      submenu: [
        {
          label: 'Daily Sales',
          click: () => {
            // Open daily sales report
          }
        },
        {
          label: 'Inventory Report',
          click: () => {
            // Open inventory report
          }
        },
        {
          label: 'Customer Statements',
          click: () => {
            // Open customer statements
          }
        }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About',
          click: () => {
            dialog.showMessageBox({
              type: 'info',
              title: 'About POS Business Manager',
              message: 'POS Business Manager v1.0.0',
              detail: 'Complete point-of-sale and business management solution.'
            });
          }
        },
        {
          label: 'Learn More',
          click: () => {
            shell.openExternal('https://github.com/your-repo/pos-business-app');
          }
        }
      ]
    }
  ];

  // macOS specific menu adjustments
  if (process.platform === 'darwin') {
    template.unshift({
      label: app.getName(),
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    });
  }

  return Menu.buildFromTemplate(template);
}