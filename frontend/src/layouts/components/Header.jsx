import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "@app/router/routes";
import {
  AppBar, Toolbar, Typography, IconButton, Menu, MenuItem, Box, Avatar, Divider,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { User, ChevronDown, LogOut, Sun, Moon } from "lucide-react";
import { useColorMode } from "@app/providers/colorMode";
import usePerfil from '@features/usuarios/hooks/usePerfil'
import { cerrarSesion } from '@features/auth/services/authService'
import { CampanaNotificaciones } from '@features/notificaciones/components/CampanaNotificaciones'

const PAGE_TITLES = {
  dashboard: "Dashboard", ventas: "Ventas", pedidos: "Pedidos", produccion: "Producción", compras: "Compras",
  proveedores: "Proveedores", insumos: "Insumos", productos: "Productos",
  usuarios: "Usuarios", categorias: "Categorías", roles: "Roles", clientes: "Clientes", 
  empleados: "Empleados",
  perfil: "Mi perfil",
  notificaciones: "Notificaciones",
};

export function Header({ page }) {
  const theme = useTheme();
  const navigate = useNavigate();
  const { mode, toggleMode } = useColorMode();
  const isDark = mode === "dark";
  const { usuario } = usePerfil(page);
  const iniciales = usuario?.nombre?.trim().split(/\s+/).slice(0, 2).map(parte => parte[0]).join("");

  const [userAnchor, setUserAnchor] = useState(null);
  const handleLogout = () => {
  setUserAnchor(null)
  cerrarSesion()
  window.location.replace(ROUTES.LANDING)
}


  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        top: 0,
        zIndex: theme.zIndex.appBar,
        bgcolor: isDark ? '#16110D' : theme.palette.background.paper,
        borderBottom: `1px solid ${theme.palette.divider}`,
        borderRadius: 0,
        color: theme.palette.text.primary,
        flexShrink: 0,
      }}
    >
      <Toolbar
        sx={{
          minHeight: 48,
          '@media (min-width:600px)': { minHeight: 48 },
          gap: 1.5,
          py: 0.5,
        }}
      >
        <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{PAGE_TITLES[page] ?? page}</Typography>
        <Box sx={{ flex: 1 }} />

        <IconButton onClick={toggleMode} title={isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
          size="small"
          sx={{ color: theme.palette.text.secondary, "&:hover": { bgcolor: theme.palette.accentDim, color: theme.palette.text.primary } }}>
          {isDark ? <Sun size={16} /> : <Moon size={16} />}
        </IconButton>

        <CampanaNotificaciones />

        <IconButton onClick={(e) => setUserAnchor(e.currentTarget)} sx={{ gap: 1, borderRadius: 1.5, px: 1, py: 0.5, "&:hover": { bgcolor: theme.palette.accentDim } }}>
          <Avatar sx={{ width: 28, height: 28, fontSize: 12, bgcolor: theme.palette.accentDim, color: theme.palette.primary.main }}>{iniciales || <User size={15} />}</Avatar>
          <Box sx={{ display: { xs: "none", sm: "flex" }, flexDirection: "column", alignItems: "flex-start", ml: 1 }}>
            <Typography sx={{ fontSize: 12, fontWeight: 500, lineHeight: 1.2 }}>{usuario?.nombre || "Mi perfil"}</Typography>
            <Typography sx={{ fontSize: 12, color: theme.palette.text.secondary, lineHeight: 1.2 }}>{usuario?.rol || ""}</Typography>
          </Box>
          <ChevronDown size={12} style={{ marginLeft: 4 }} />
        </IconButton>
        <Menu
          anchorEl={userAnchor}
          open={Boolean(userAnchor)}
          onClose={() => setUserAnchor(null)}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
          transformOrigin={{ vertical: "top", horizontal: "right" }}
          slotProps={{ paper: {
            sx: {
              width: 260,
              mt: 1,
              bgcolor: theme.palette.background.paper,
              border: `1px solid ${theme.palette.divider}`,
            },
          } }}
        >
          <Box sx={{ px: 2, py: 1.5, borderBottom: `1px solid ${theme.palette.divider}` }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{usuario?.nombre || "Mi perfil"}</Typography>
            <Typography sx={{ fontSize: 12, color: theme.palette.text.secondary }}>{usuario?.email || ""}</Typography>
          </Box>
           <MenuItem
            sx={{ gap: 1.5 }}
            onClick={() => { setUserAnchor(null); navigate(ROUTES.PERFIL); }}
          >
            <User size={13} /> Mi perfil
          </MenuItem>
          <Divider />
          <MenuItem onClick={handleLogout}>
              <LogOut size={18} />
                Cerrar sesión
          </MenuItem>
        </Menu>
      </Toolbar>
    </AppBar>
  );
}
