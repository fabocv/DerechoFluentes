# DerechoFluentes

Mapa de los derechos de agua concedidos a empresas en la Región de Los Ríos, Chile.

Es un prototipo independiente, sin relación con la Dirección General de Aguas (DGA).

## Archivos

- `index.html`: la aplicación web.
- `derechos_los_rios.geojson`: los datos.

## Cómo verlo en tu equipo

```bash
python3 -m http.server 8000
```

Luego abre <http://localhost:8000>. Necesita conexión a internet para cargar el mapa base.

## Datos

- **Fuente:** [DGA, derechos de aprovechamiento de aguas registrados](https://dga.mop.gob.cl/derechos-de-agua/derechos-registrados/)
- **Extracción:** diciembre de 2026
- **Criterio:** empresas con al menos un registro de caudal de 1.000 l/s o más. Se muestran todos sus registros.

## Ten en cuenta

- Un derecho concedido no indica cuánta agua se usa hoy, ni que el solicitante siga siendo el titular.
- Las empresas se identificaron por su nombre (S.A., Ltda., SpA, etc.), así que puede haber omisiones o errores.
- Algunas unidades de caudal parecen erróneas en el origen. Se marcan como dudosas y, para filtrar, se interpretan como l/s.
- Las ubicaciones son aproximadas. Sin coordenadas válidas, el punto se ubica en la cabecera de la comuna o no aparece en el mapa.

## Correcciones y Segerencias

Escribe a **derechofluentes@gmail.com**

## Autor

Fabián Catalán (Fabo)