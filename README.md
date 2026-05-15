# Space Cleaner AI - SCAI v0.1.0-beta

Una aplicación de escritorio para gestionar y optimizar tu sistema Windows, con inteligencia artificial para detectar y resolver problemas automáticamente.

## Características Actuales

### Desinstalador de Aplicaciones
- Lista completa de todos los programas instalados en el sistema
- Búsqueda y filtrado en tiempo real
- Selección múltiple con checkboxes para desinstalación masiva
- Iconos reales extraídos de cada aplicación
- Menú contextual con opciones de desinstalar, abrir ubicación y copiar información
- Ordenamiento por nombre, versión, tamaño y fecha de instalación

### Actualizador de Controladores
- Detecta todos los controladores instalados en el sistema
- Identifica controladores desactualizados (más de 1 año)
- Indicador visual de estado (OK / Actualizar)
- Búsqueda y filtrado por nombre o fabricante

### Información del Sistema
- Sistema operativo y versión
- Procesador, núcleos y arquitectura
- Memoria RAM total, en uso y disponible
- Tarjeta gráfica
- Resumen de programas y controladores detectados

### Configuración Personalizable
- **General**: Inicio automático, minimizar a bandeja, confirmación de desinstalación
- **Apariencia**: Modo oscuro/claro y 8 colores de acento personalizables
- **Actualizaciones**: Verificación automática de actualizaciones
- **Privacidad**: Control de telemetría e historial
- **Acerca de**: Información de la versión SCAI y enlaces legales

### Interfaz Profesional
- Diseño moderno estilo CCleaner con tema oscuro
- Ventana personalizada sin bordes del sistema
- Barra de título con botones de minimizar, maximizar y cerrar
- Sidebar con navegación por secciones
- Notificaciones toast para feedback al usuario
- Modales de confirmación para acciones destructivas

## Instalación

### Requisitos
- Windows 10 o superior
- Node.js 18+ (solo para desarrollo)

### Ejecutar desde código fuente
```bash
cd system-cleaner
npm install
npm start
```

### Ejecutar como administrador
Para acceso completo a todos los programas y controladores del sistema:
1. Haz clic derecho en `run.bat`
2. Selecciona "Ejecutar como administrador"

## Compilación

Generar ejecutables para Windows:

```bash
npm run build
```

Esto genera en la carpeta `dist/`:
- **Space Cleaner AI Setup 0.1.0.exe** - Instalador NSIS con acceso directo
- **Space Cleaner AI 0.1.0.exe** - Versión portable (un solo .exe)

### Compilación sin empaquetar
```bash
npm run build:dir
```

## Estructura del Proyecto

```
space-cleaner-ai/
── assets/                 # Imágenes originales
│   └── space-cleaner.png   # Logo del proyecto
├── icons/                  # Iconos generados
│   ├── icon.ico            # Icono principal (multi-tamaño)
│   ├── icon-16x16.png
│   ├── icon-32x32.png
│   ├── icon-48x48.png
│   ├── icon-64x64.png
│   ├── icon-128x128.png
│   └── icon-256x256.png
── dist/                   # Compilados (se genera con npm run build)
├── main.js                 # Proceso principal de Electron
├── renderer.js             # Lógica de la interfaz
├── index.html              # Estructura HTML
├── styles.css              # Estilos con tema oscuro/claro
├── package.json            # Configuración del proyecto
├── generate-icons.js       # Script para generar iconos
└── run.bat                 # Ejecutar como administrador
```

## Tecnologías

- **Electron** - Framework para aplicaciones de escritorio
- **PowerShell** - Obtención de datos del sistema (programas, drivers, hardware)
- **WMI/CIM** - Consulta de información del sistema
- **Registro de Windows** - Lectura de programas instalados
- **localStorage** - Persistencia de preferencias de usuario

## Futuro: Análisis con Inteligencia Artificial (SCAI)

La visión de Space Cleaner AI es integrar **inteligencia artificial** para transformar la gestión del sistema:

### Diagnóstico Inteligente
- Análisis automático del estado del sistema usando modelos de IA
- Detección proactiva de problemas antes de que afecten al usuario
- Identificación de cuellos de botella en rendimiento

### Recomendaciones Personalizadas
- Sugerencias basadas en el uso real del equipo
- Priorización de acciones según impacto en rendimiento
- Explicaciones en lenguaje natural de cada problema detectado

### Detección de Problemas
- **Rendimiento**: Procesos que consumen recursos innecesariamente
- **Almacenamiento**: Archivos temporales, duplicados y espacio recuperable
- **Seguridad**: Software desactualizado, vulnerabilidades conocidas
- **Controladores**: Drivers incompatibles o con problemas reportados
- **Inicio**: Programas que ralentizan el arranque del sistema

### Asistente Virtual
- Chat integrado para consultar sobre el estado del equipo
- Explicaciones detalladas de cada problema encontrado
- Guía paso a paso para resolver problemas complejos
- Historial de cambios y mejoras realizadas

### Aprendizaje Continuo
- El sistema aprende de los patrones de uso del usuario
- Mejora las recomendaciones con el tiempo
- Adaptación al hardware y software específico de cada equipo

---

## Licencia

MIT

## Autor

Space Cleaner AI - SCAI © 2026
