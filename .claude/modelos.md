# Modelo y esfuerzo por tarea

Instrucciones genéricas (sirven en cualquier proyecto: copia `.claude/modelos.md` y `.claude/agents/` y agrega `@.claude/modelos.md` al `CLAUDE.md`).

El modelo principal de la conversación es fijo y **del nivel más alto** (lo elige el usuario; hoy Fable 5.2). Esfuerzo **medio** para el día a día y **alto** en las conversaciones delicadas (permisos, servidor, datos, producción). Como el principal ya es el modelo más capaz, **decide el enfoque y ejecuta directo**: no consulta a un asesor antes de empezar (se retiró el 06-12-2026: era el mismo modelo releyendo el repositorio desde cero, dos veces por tarea, y alargaba cada pedido varios minutos).

Lo que cambia según la tarea es **a qué subagente se le pasa trabajo**:

| Subagente | Modelo | Para qué |
| --- | --- | --- |
| `asesor` | Opus 5.6, esfuerzo alto (elegido por el usuario, 22-12-2026; antes Fable 5.2) | **Revisar el cambio terminado** cuando es delicado: una lectura con ojos frescos, antes del commit o del PR. Solo lectura. |
| `buscador` | económico, esfuerzo bajo | Buscar y verificar en el código. Solo lectura. |

## Clasificar cada pedido al empezar

Antes de trabajar, clasifica el pedido y dilo en **una línea visible**, p. ej. «Básica: la hago directo» o «Delicada (toca permisos): la hago directo y el asesor revisa al final».

Es **delicada** si se cumple al menos una:
1. Un error puede perder datos, abrir un hueco de seguridad o afectar a usuarios reales.
2. Es difícil de deshacer (datos, permisos, servidor, producción).

Si no, es **básica**, aunque sea grande o toque muchas partes: la hace el modelo principal directo, sin asesor. Si el pedido es ambiguo o hay que elegir entre enfoques que le importan al usuario, se le pregunta **al usuario**, no a un subagente. Si es solo buscar, leer o verificar en muchos archivos, va al `buscador`.

## Flujo de una tarea delicada

1. **El modelo principal decide el enfoque y ejecuta.**
2. **Asesor al final,** antes del commit o del PR: que revise el diff real (pásale el diff y qué debía lograr el cambio, no tu conclusión). Corrige lo que encuentre o explica por qué no.

## El usuario manda

- Si el usuario dice «usa el asesor» (también para decidir un enfoque antes de empezar) o «no hace falta», se hace así aunque la clasificación diga otra cosa.
- No pases a un subagente un cambio chico: explicarle el contexto cuesta más que hacerlo directo.
