import type { UUID } from '../types/types';

export interface ExerciseGuide {
  /** Pasos de ejecución, en orden. */
  steps: readonly string[];
  /** Error frecuente o consejo clave. */
  tip: string;
}

/** Mismo formato de ID que el catálogo base (`src/db/seedExercises.ts`). */
const id = (n: number): string => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

/**
 * Guías de técnica del catálogo base (texto propio). Los ejercicios creados por el usuario no
 * tienen guía. Clave: número de ID del catálogo.
 */
const GUIDES: Readonly<Record<number, ExerciseGuide>> = {
  // Pecho
  1: {
    steps: [
      'Acostate con los ojos bajo la barra, pies firmes en el piso y omóplatos juntos y hacia abajo.',
      'Agarrá la barra un poco más ancho que los hombros y sacala del soporte con los brazos extendidos.',
      'Bajala controlada hasta tocar la parte baja del pecho, con los codos a unos 45° del torso.',
      'Empujá hacia arriba y levemente hacia atrás hasta extender los brazos.',
    ],
    tip: 'No rebotes la barra en el pecho ni despegues la cola del banco.',
  },
  2: {
    steps: [
      'Inclinación del banco entre 30° y 45°. Sentate con una mancuerna en cada muslo y llevalas a la altura del pecho al acostarte.',
      'Con las palmas hacia adelante, empujá hasta que las mancuernas casi se toquen arriba.',
      'Bajá controlando hasta sentir el estiramiento del pecho, con los codos algo por debajo de los hombros.',
    ],
    tip: 'Mantené los omóplatos apoyados y juntos todo el recorrido.',
  },
  3: {
    steps: [
      'Banco a 30°–45°, ojos bajo la barra y omóplatos retraídos.',
      'Bajá la barra hasta la parte alta del pecho, debajo de las clavículas.',
      'Empujá hasta extender los brazos sin bloquear de golpe los codos.',
    ],
    tip: 'Más inclinación no es mejor: por encima de 45° trabaja sobre todo el hombro.',
  },
  4: {
    steps: [
      'Poleas a la altura del pecho o un poco más arriba. Un paso adelante, torso levemente inclinado.',
      'Con los codos apenas flexionados y fijos, cerrá los brazos en arco hasta juntar las manos delante del pecho.',
      'Volvé despacio hasta sentir el estiramiento, sin pasar los brazos por detrás del cuerpo.',
    ],
    tip: 'El movimiento es de abrazo: si doblás y estirás los codos se convierte en un press.',
  },
  5: {
    steps: [
      'Ajustá el asiento para que las manijas queden a la altura de la parte media del pecho.',
      'Espalda apoyada y omóplatos juntos; empujá hasta casi extender los brazos.',
      'Volvé controlando hasta que las manos queden a la altura del pecho.',
    ],
    tip: 'Anotá la altura del asiento en la nota del ejercicio para repetirla siempre igual.',
  },
  6: {
    steps: [
      'Sostenete en las paralelas con los brazos extendidos y el torso levemente inclinado hacia adelante.',
      'Bajá flexionando los codos hasta que los hombros queden a la altura de los codos o un poco más abajo.',
      'Empujá hasta volver a extender los brazos.',
    ],
    tip: 'Si duelen los hombros, acortá el recorrido. Cuando hagas 12 o más, sumá lastre.',
  },
  // Espalda
  7: {
    steps: [
      'Ajustá el rodillo sobre los muslos y agarrá la barra un poco más ancho que los hombros.',
      'Llevá el pecho hacia arriba y tirá de la barra hacia la parte alta del pecho, llevando los codos hacia abajo.',
      'Volvé despacio hasta extender los brazos por completo.',
    ],
    tip: 'No tires con el cuerpo hacia atrás: la inclinación del torso tiene que ser mínima.',
  },
  8: {
    steps: [
      'Colgate de la barra con las palmas hacia adelante, un poco más ancho que los hombros.',
      'Tirá llevando los codos hacia abajo y atrás hasta pasar el mentón por encima de la barra.',
      'Bajá controlado hasta extender los brazos.',
    ],
    tip: 'Si todavía no llegás a 5, usá una banda de asistencia o hacé solo la bajada lenta.',
  },
  9: {
    steps: [
      'Sentate con los pies apoyados y las rodillas levemente flexionadas, espalda recta.',
      'Tirá del agarre hacia el abdomen llevando los codos hacia atrás y juntando los omóplatos.',
      'Volvé estirando los brazos sin redondear la espalda.',
    ],
    tip: 'El torso casi no se mueve: no hagas palanca hacia atrás para mover más peso.',
  },
  10: {
    steps: [
      'Agarrá la barra a lo ancho de los hombros e inclinate con la espalda recta hasta quedar entre 30° y 45° respecto del piso.',
      'Tirá de la barra hacia el ombligo llevando los codos hacia atrás.',
      'Bajala controlada sin cambiar la inclinación del torso.',
    ],
    tip: 'Si tenés que enderezarte para subir la barra, el peso es demasiado.',
  },
  11: {
    steps: [
      'Apoyá una mano y la rodilla del mismo lado en un banco, espalda paralela al piso.',
      'Con la mancuerna colgando, tirá llevando el codo hacia la cadera.',
      'Bajá hasta estirar el brazo por completo.',
    ],
    tip: 'Pensá en llevar el codo atrás, no en subir la mano.',
  },
  45: {
    steps: [
      'Parate sobre la plataforma con las rodillas flexionadas y el torso inclinado, espalda recta.',
      'Tirá del agarre hacia el pecho juntando los omóplatos.',
      'Bajá controlando sin perder la inclinación.',
    ],
    tip: 'Mantené el pecho alto: si la espalda se redondea, bajá el peso.',
  },
  12: {
    steps: [
      'De pie frente a la polea alta, agarrá la barra o la cuerda con los brazos casi extendidos.',
      'Con el torso levemente inclinado, llevá las manos en arco hasta los muslos.',
      'Volvé despacio hasta la altura de la cabeza.',
    ],
    tip: 'Los codos quedan fijos: si se doblan, el ejercicio pasa a los tríceps.',
  },
  // Hombros
  13: {
    steps: [
      'De pie, barra apoyada sobre la parte alta del pecho, agarre algo más ancho que los hombros.',
      'Apretá glúteos y abdomen y empujá la barra hacia arriba, corriendo la cabeza hacia atrás para dejarla pasar.',
      'Terminá con la barra sobre la cabeza y los brazos extendidos; bajá controlado.',
    ],
    tip: 'No arquees la zona lumbar para empujar: si pasa, bajá el peso.',
  },
  14: {
    steps: [
      'Sentate en un banco con respaldo vertical, mancuernas a la altura de los hombros.',
      'Empujá hacia arriba hasta casi extender los brazos.',
      'Bajá hasta que las mancuernas queden a la altura de las orejas.',
    ],
    tip: 'Los codos van un poco por delante del cuerpo, no totalmente abiertos a los costados.',
  },
  43: {
    steps: [
      'De pie, mancuernas a la altura de los hombros con las palmas hacia adelante.',
      'Con el abdomen firme, empujá hacia arriba hasta extender los brazos.',
      'Bajá controlando hasta la altura de los hombros.',
    ],
    tip: 'Sin impulso de piernas: si lo necesitás, es un push press, no un press militar.',
  },
  15: {
    steps: [
      'De pie, una mancuerna en cada mano a los costados, codos apenas flexionados.',
      'Elevá los brazos hacia los costados hasta la altura de los hombros.',
      'Bajá despacio, sin dejar caer las mancuernas.',
    ],
    tip: 'Usá poco peso: si balanceás el cuerpo, trabaja el trapecio y no el deltoides.',
  },
  16: {
    steps: [
      'Polea baja, agarrá el estribo con la mano del lado contrario y parate de costado.',
      'Elevá el brazo hacia el costado hasta la altura del hombro.',
      'Volvé despacio cruzando un poco por delante del cuerpo.',
    ],
    tip: 'La polea mantiene la tensión abajo: aprovechá todo el recorrido.',
  },
  17: {
    steps: [
      'Polea a la altura de la cara con cuerda. Agarrala con las palmas hacia adentro.',
      'Tirá hacia la cara separando las manos y llevando los codos altos y hacia atrás.',
      'Volvé estirando los brazos de forma controlada.',
    ],
    tip: 'Al final del tirón las manos quedan a los costados de la cabeza, como mostrando los bíceps.',
  },
  18: {
    steps: [
      'Inclinate hacia adelante con la espalda recta, mancuernas colgando debajo del pecho.',
      'Con los codos apenas flexionados, abrí los brazos hacia los costados.',
      'Bajá despacio hasta la posición inicial.',
    ],
    tip: 'No juntes los omóplatos: el movimiento sale del hombro.',
  },
  46: {
    steps: [
      'Sentate mirando al respaldo y ajustá las manijas a la altura de los hombros.',
      'Con los brazos casi extendidos, llevá las manijas hacia atrás en arco.',
      'Volvé controlando sin que las placas choquen.',
    ],
    tip: 'Mantené el pecho apoyado en el respaldo todo el tiempo.',
  },
  // Brazos
  19: {
    steps: [
      'De pie, mancuernas a los costados con las palmas hacia adelante.',
      'Flexioná los codos subiendo las mancuernas sin mover los codos de lugar.',
      'Bajá controlado hasta estirar los brazos.',
    ],
    tip: 'Si los codos se van hacia adelante o balanceás el torso, bajá el peso.',
  },
  20: {
    steps: [
      'De pie, barra con agarre supino al ancho de los hombros.',
      'Flexioná los codos subiendo la barra hasta la altura del pecho.',
      'Bajá despacio hasta extender los brazos.',
    ],
    tip: 'Codos pegados al cuerpo y sin impulso de cadera.',
  },
  21: {
    steps: [
      'De pie, mancuernas a los costados con las palmas mirándose entre sí.',
      'Flexioná los codos manteniendo ese agarre neutro.',
      'Bajá controlado.',
    ],
    tip: 'Trabaja también el braquial y el antebrazo: suele permitir más peso que el curl común.',
  },
  22: {
    steps: [
      'Apoyá la parte de atrás de los brazos en el banco Scott, axilas contra el borde.',
      'Flexioná los codos subiendo la barra o mancuerna.',
      'Bajá despacio hasta casi extender el brazo.',
    ],
    tip: 'No extiendas de golpe abajo: es donde más se exige el codo.',
  },
  44: {
    steps: [
      'Frente a la polea baja con barra o cuerda, codos pegados al cuerpo.',
      'Flexioná los codos subiendo el agarre hacia los hombros.',
      'Volvé despacio manteniendo la tensión.',
    ],
    tip: 'Un paso atrás de la polea mantiene la tensión en todo el recorrido.',
  },
  23: {
    steps: [
      'Frente a la polea alta, agarrá la barra o la cuerda con los codos pegados al cuerpo.',
      'Extendé los codos empujando hacia abajo hasta estirar los brazos.',
      'Volvé despacio hasta que los antebrazos queden paralelos al piso.',
    ],
    tip: 'Solo se mueven los antebrazos: los codos no se despegan del cuerpo.',
  },
  24: {
    steps: [
      'Acostado en un banco, barra Z con los brazos extendidos sobre el pecho.',
      'Flexioná los codos bajando la barra hacia la frente o un poco por detrás de la cabeza.',
      'Extendé los codos hasta volver arriba.',
    ],
    tip: 'Los codos apuntan al techo y no se abren hacia los costados.',
  },
  25: {
    steps: [
      'Sentado o de pie, sostené una mancuerna o la cuerda de la polea por detrás de la cabeza.',
      'Extendé los codos hasta estirar los brazos hacia arriba.',
      'Bajá despacio hasta sentir el estiramiento del tríceps.',
    ],
    tip: 'Es la variante que más estira la cabeza larga del tríceps: no recortes el recorrido.',
  },
  26: {
    steps: [
      'Acostado como en el press de banca, agarrá la barra a lo ancho de los hombros.',
      'Bajala hacia la parte baja del pecho con los codos pegados al cuerpo.',
      'Empujá hasta extender los brazos.',
    ],
    tip: 'Agarre al ancho de hombros, no más cerrado: un agarre muy estrecho castiga las muñecas.',
  },
  // Piernas
  27: {
    steps: [
      'Barra apoyada sobre los trapecios, pies al ancho de los hombros y puntas un poco hacia afuera.',
      'Tomá aire, apretá el abdomen y bajá llevando la cadera atrás y las rodillas en la dirección de los pies.',
      'Bajá al menos hasta que los muslos queden paralelos al piso y subí empujando con todo el pie.',
    ],
    tip: 'Las rodillas siguen la línea de las puntas de los pies: que no se cierren al subir.',
  },
  28: {
    steps: [
      'Sentate con la espalda bien apoyada y los pies en el medio de la plataforma, al ancho de la cadera.',
      'Quitá los seguros y bajá la plataforma flexionando las rodillas.',
      'Empujá hasta casi extender las piernas, sin bloquear las rodillas.',
    ],
    tip: 'Bajá hasta donde la cola siga apoyada: si se despega, el recorrido es demasiado.',
  },
  29: {
    steps: [
      'Apoyá la espalda y los hombros en las almohadillas, pies al ancho de la cadera.',
      'Bajá flexionando las rodillas hasta al menos 90°.',
      'Subí empujando con todo el pie.',
    ],
    tip: 'Pies más adelante en la plataforma reparten más el trabajo hacia los glúteos.',
  },
  30: {
    steps: [
      'Ajustá el respaldo para que las rodillas queden alineadas con el eje de la máquina.',
      'Extendé las rodillas hasta estirar las piernas.',
      'Bajá despacio sin dejar caer las placas.',
    ],
    tip: 'Sostené un segundo arriba con el cuádriceps apretado.',
  },
  31: {
    steps: [
      'De espaldas a un banco, apoyá el empeine de un pie sobre él y adelantá el otro.',
      'Bajá flexionando la rodilla de adelante hasta que el muslo quede casi paralelo al piso.',
      'Subí empujando con el pie de adelante. Completá las reps y cambiá de pierna.',
    ],
    tip: 'Registrá el peso de cada mancuerna; las reps son por pierna.',
  },
  32: {
    steps: [
      'De pie con la barra o mancuernas delante de los muslos, rodillas levemente flexionadas.',
      'Llevá la cadera hacia atrás bajando el peso pegado a las piernas, con la espalda recta.',
      'Bajá hasta sentir el estiramiento de los isquiotibiales y subí empujando la cadera hacia adelante.',
    ],
    tip: 'Las rodillas casi no se flexionan: el movimiento es de bisagra de cadera.',
  },
  33: {
    steps: [
      'Acostate boca abajo con el rodillo por encima de los talones y las rodillas apenas fuera del banco.',
      'Flexioná las rodillas llevando los talones hacia la cola.',
      'Bajá despacio hasta casi estirar las piernas.',
    ],
    tip: 'No levantes la cadera del banco para ayudarte.',
  },
  34: {
    steps: [
      'Sentate con las rodillas alineadas con el eje de la máquina y el rodillo sobre los muslos ajustado.',
      'Flexioná las rodillas empujando el rodillo de abajo hacia atrás.',
      'Volvé despacio hasta estirar las piernas.',
    ],
    tip: 'Inclinar el torso un poco hacia adelante aumenta el estiramiento.',
  },
  35: {
    steps: [
      'Apoyá la parte alta de la espalda en un banco y la barra (con protector) sobre la cadera.',
      'Con los pies firmes, empujá la cadera hacia arriba hasta que el torso quede paralelo al piso.',
      'Apretá los glúteos arriba y bajá controlado.',
    ],
    tip: 'Mentón hacia el pecho y costillas abajo: el movimiento sale de la cadera, no de la zona lumbar.',
  },
  36: {
    steps: [
      'Sentate con la espalda apoyada y las almohadillas por fuera de las rodillas.',
      'Separá las piernas empujando hacia afuera.',
      'Volvé despacio sin que las placas choquen.',
    ],
    tip: 'Inclinar el torso hacia adelante cambia el énfasis hacia el glúteo mayor.',
  },
  37: {
    steps: [
      'Parate con la punta de los pies en el borde de un escalón o la máquina, talones en el aire.',
      'Subí lo más alto posible sobre las puntas.',
      'Bajá despacio hasta estirar bien los gemelos.',
    ],
    tip: 'Pausá un segundo abajo para no usar el rebote.',
  },
  38: {
    steps: [
      'Sentate con las rodillas bajo la almohadilla y la punta de los pies en la plataforma.',
      'Subí los talones lo más alto posible.',
      'Bajá despacio hasta estirar.',
    ],
    tip: 'Con la rodilla flexionada trabaja sobre todo el sóleo: complementa a la versión de pie.',
  },
  // Core
  39: {
    steps: [
      'De rodillas frente a la polea alta, sostené la cuerda a los costados de la cabeza.',
      'Flexioná el torso llevando los codos hacia los muslos, redondeando la espalda.',
      'Volvé despacio sin dejar que la polea te levante.',
    ],
    tip: 'La cadera queda quieta: el movimiento es de la columna, no de sentarse sobre los talones.',
  },
  40: {
    steps: [
      'Colgate de la barra con los brazos extendidos.',
      'Subí las piernas (dobladas o estiradas) hasta la altura de la cadera o más arriba.',
      'Bajá despacio sin balancearte.',
    ],
    tip: 'Intentá enrollar la pelvis hacia arriba al final: ahí trabaja de verdad el abdomen.',
  },
  41: {
    steps: [
      'Apoyá los antebrazos en el piso con los codos debajo de los hombros.',
      'Extendé las piernas y formá una línea recta de la cabeza a los talones.',
      'Sostené la posición apretando abdomen y glúteos.',
    ],
    tip: 'Anotá los segundos en lugar de las reps. Si la cadera se hunde, terminá la serie.',
  },
  42: {
    steps: [
      'Pies al ancho de la cadera con la barra sobre la mitad del pie.',
      'Agarrá la barra, bajá la cadera hasta que la espalda quede recta y tensá todo el cuerpo.',
      'Empujá el piso con las piernas y llevá la cadera adelante hasta quedar erguido, con la barra pegada al cuerpo.',
      'Bajá llevando primero la cadera atrás.',
    ],
    tip: 'La espalda no se redondea en ningún momento. Si pasa, el peso es demasiado.',
  },
  // Ampliación del catálogo (fase 7)
  // Flexiones
  47: {
    steps: [
      'Apoyá las manos en el piso un poco más anchas que los hombros y los pies juntos o separados al ancho de la cadera.',
      'Con el cuerpo en línea recta de la cabeza a los talones, bajá el pecho flexionando los codos a unos 45° del torso.',
      'Bajá hasta que el pecho casi toque el piso y empujá hasta extender los brazos.',
    ],
    tip: 'Si todavía no podés, apoyá las manos en un banco o una pared: bajá la inclinación de a poco.',
  },
  // Press de banca con mancuernas
  48: {
    steps: [
      'Sentate con una mancuerna en cada muslo y acostate llevándolas al pecho, con los pies firmes en el piso.',
      'Con las palmas hacia adelante y los omóplatos juntos, empujá hasta que las mancuernas casi se toquen arriba.',
      'Bajá controlando hasta sentir el estiramiento del pecho, con los codos algo por debajo de los hombros.',
    ],
    tip: 'Permite más recorrido que la barra: no rebotes abajo y mantené las muñecas rectas.',
  },
  // Aperturas con mancuernas
  49: {
    steps: [
      'Acostado en el banco, sostené las mancuernas sobre el pecho con las palmas enfrentadas y los codos apenas flexionados.',
      'Abrí los brazos en arco hasta sentir el estiramiento del pecho, sin bajar más allá de la altura del banco.',
      'Volvé por el mismo arco apretando el pecho, como cerrando un abrazo.',
    ],
    tip: 'Usá poco peso: con carga de más el ejercicio se vuelve un press y pierde su razón de ser.',
  },
  // Aperturas en máquina (pec deck)
  50: {
    steps: [
      'Ajustá el asiento para que las manijas queden a la altura del pecho y apoyá bien la espalda.',
      'Con los codos levemente flexionados, juntá las manijas delante del pecho.',
      'Volvé despacio hasta sentir el estiramiento, sin que las placas choquen.',
    ],
    tip: 'Hacé una pausa de un segundo con las manijas juntas para sentir el pecho.',
  },
  // Remo invertido
  51: {
    steps: [
      'Acostate debajo de una barra firme (o una mesa resistente) y agarrala con las manos al ancho de los hombros.',
      'Con el cuerpo recto de la cabeza a los talones, tirá del pecho hacia la barra juntando los omóplatos.',
      'Bajá controlando hasta extender los brazos.',
    ],
    tip: 'Cuanto más horizontal el cuerpo, más difícil. Doblá las rodillas para hacerlo más fácil.',
  },
  // Remo en máquina
  52: {
    steps: [
      'Ajustá el asiento y apoyá el pecho en la almohadilla, con los brazos extendidos agarrando las manijas.',
      'Tirá llevando los codos hacia atrás y juntando los omóplatos.',
      'Volvé despacio hasta extender los brazos, sin despegar el pecho.',
    ],
    tip: 'Pensá en llevar los codos atrás, no en tirar con las manos.',
  },
  // Press Arnold
  53: {
    steps: [
      'Sentado, con las mancuernas a la altura del pecho y las palmas hacia vos.',
      'Empujá hacia arriba girando las muñecas hasta que las palmas miren hacia adelante.',
      'Terminá con los brazos extendidos y bajá invirtiendo el giro.',
    ],
    tip: 'Con poco peso y a ritmo lento: el giro es lo que lo diferencia del press común.',
  },
  // Flexiones en pica
  54: {
    steps: [
      'Apoyá manos y pies en el piso formando una V invertida, con la cadera alta.',
      'Flexioná los codos llevando la cabeza hacia el piso, entre las manos.',
      'Empujá hasta volver a la posición inicial.',
    ],
    tip: 'Cuanto más verticales el torso, más trabaja el hombro. Subí los pies a un banco para hacerlo más difícil.',
  },
  // Fondos en banco
  55: {
    steps: [
      'Sentate al borde de un banco, apoyá las manos al lado de la cadera y deslizá el cuerpo hacia adelante.',
      'Flexioná los codos hacia atrás hasta que los brazos formen unos 90°.',
      'Empujá con los tríceps hasta extender los brazos.',
    ],
    tip: 'No bajes más de 90° y mantené la espalda pegada al banco: protege los hombros.',
  },
  // Patada de tríceps con mancuerna
  56: {
    steps: [
      'Con una rodilla y una mano apoyadas en un banco, llevá el codo de la otra mano pegado al torso, a la altura de la espalda.',
      'Extendé el codo hacia atrás hasta estirar el brazo.',
      'Volvé despacio hasta que el antebrazo quede vertical.',
    ],
    tip: 'Solo se mueve el antebrazo: el codo queda fijo.',
  },
  // Extensión de tríceps sobre la cabeza con mancuerna
  57: {
    steps: [
      'Sentado o de pie, sostené una mancuerna con las dos manos por detrás de la cabeza.',
      'Extendé los codos hasta estirar los brazos hacia arriba.',
      'Bajá despacio hasta sentir el estiramiento del tríceps.',
    ],
    tip: 'Mantené los codos apuntando hacia adelante y cerca de las orejas.',
  },
  // Flexiones diamante
  58: {
    steps: [
      'Apoyá las manos debajo del pecho, juntando los pulgares y los índices formando un rombo.',
      'Bajá el pecho hacia las manos con los codos pegados al cuerpo.',
      'Empujá hasta extender los brazos.',
    ],
    tip: 'Si te molestan las muñecas o los codos, hacelas con las manos un poco más abiertas.',
  },
  // Curl inclinado con mancuernas
  59: {
    steps: [
      'Sentate en un banco inclinado a unos 45° con los brazos colgando, palmas hacia adelante.',
      'Flexioná los codos subiendo las mancuernas sin mover los hombros.',
      'Bajá despacio hasta estirar por completo el brazo.',
    ],
    tip: 'La posición estira el bíceps al máximo: usá menos peso que en un curl de pie.',
  },
  // Sentadilla goblet
  60: {
    steps: [
      'Sostené una mancuerna vertical contra el pecho, con las dos manos debajo de la parte de arriba.',
      'Con los pies al ancho de los hombros, bajá llevando la cadera atrás y abajo, manteniendo el pecho alto.',
      'Bajá hasta que los muslos queden paralelos al piso y subí empujando con todo el pie.',
    ],
    tip: 'Los codos pasan entre las rodillas abajo: es una buena guía para abrir la cadera.',
  },
  // Zancadas con mancuernas
  61: {
    steps: [
      'De pie, con una mancuerna en cada mano a los costados.',
      'Da un paso largo hacia adelante y bajá hasta que ambas rodillas formen unos 90°.',
      'Empujá con el pie de adelante para volver y alterná de pierna.',
    ],
    tip: 'La rodilla de adelante no pasa de la punta del pie y el torso se mantiene erguido.',
  },
  // Sentadilla con peso corporal
  62: {
    steps: [
      'Pies al ancho de los hombros, puntas levemente hacia afuera y brazos al frente.',
      'Bajá llevando la cadera atrás y abajo, con el pecho alto.',
      'Bajá hasta que los muslos queden paralelos al piso y subí empujando con todo el pie.',
    ],
    tip: 'Cuando te resulte fácil, hacela más lenta (3 segundos bajando) o con pausa abajo.',
  },
  // Peso muerto rumano con mancuernas
  63: {
    steps: [
      'De pie, con una mancuerna en cada mano delante de los muslos y las rodillas apenas flexionadas.',
      'Llevá la cadera hacia atrás bajando las mancuernas pegadas a las piernas, con la espalda recta.',
      'Bajá hasta sentir el estiramiento de los isquiotibiales y subí empujando la cadera hacia adelante.',
    ],
    tip: 'Las rodillas casi no se flexionan: el movimiento es una bisagra de cadera.',
  },
  // Puente de glúteos
  64: {
    steps: [
      'Acostado boca arriba con las rodillas flexionadas y los pies apoyados al ancho de la cadera.',
      'Empujá con los talones y subí la cadera hasta alinear hombros, cadera y rodillas.',
      'Apretá los glúteos un segundo arriba y bajá controlado.',
    ],
    tip: 'Si lo sentís en la zona lumbar, acercá los pies a la cola y no arquees la espalda arriba.',
  },
  // Hip thrust con mancuerna
  65: {
    steps: [
      'Apoyá la parte alta de la espalda en un banco y una mancuerna sobre la cadera, sujetándola con las dos manos.',
      'Con los pies firmes, empujá la cadera hacia arriba hasta que el torso quede paralelo al piso.',
      'Apretá los glúteos arriba y bajá controlado.',
    ],
    tip: 'Mentón hacia el pecho y costillas abajo: el movimiento sale de la cadera, no de la zona lumbar.',
  },
  // Subida al banco (step-up)
  66: {
    steps: [
      'Parate frente a un banco o cajón firme, con una mancuerna en cada mano.',
      'Apoyá todo un pie arriba y subí empujando con esa pierna, sin impulsarte con la de abajo.',
      'Bajá controlado y completá las repeticiones antes de cambiar de pierna.',
    ],
    tip: 'Elegí una altura en que la rodilla quede cerca de los 90° arriba.',
  },
  // Elevación de talones con mancuernas
  67: {
    steps: [
      'De pie sobre un escalón, con la punta de los pies apoyada y los talones en el aire, mancuernas a los costados.',
      'Subí lo más alto posible sobre las puntas.',
      'Bajá despacio hasta estirar bien los gemelos.',
    ],
    tip: 'Pausa de un segundo arriba y abajo: así no usás el rebote. Podés hacerlo a una pierna.',
  },
  // Patada de glúteo en polea
  68: {
    steps: [
      'Colocá una tobillera en la polea baja y parate mirando la máquina, apoyando las manos.',
      'Llevá la pierna hacia atrás con la rodilla casi extendida, apretando el glúteo.',
      'Volvé despacio sin dejar caer la pila.',
    ],
    tip: 'No arquees la espalda para subir más la pierna: el rango termina cuando la cadera se mueve.',
  },
  // Abdominales (crunch)
  69: {
    steps: [
      'Acostado boca arriba con las rodillas flexionadas y los pies apoyados, manos a los costados de la cabeza.',
      'Enrollá el torso levantando los hombros del piso, llevando las costillas hacia la cadera.',
      'Bajá despacio sin apoyar del todo la cabeza.',
    ],
    tip: 'No tires del cuello con las manos: el movimiento sale del abdomen.',
  },
  // Plancha lateral
  70: {
    steps: [
      'Acostado de costado, apoyá el antebrazo debajo del hombro y las piernas extendidas, una sobre la otra.',
      'Levantá la cadera hasta formar una línea recta de la cabeza a los pies.',
      'Sostené la posición y repetí del otro lado.',
    ],
    tip: 'Anotá los segundos por lado. Si es muy difícil, apoyá la rodilla de abajo.',
  },
  // Bicho muerto (dead bug)
  71: {
    steps: [
      'Acostado boca arriba, con los brazos extendidos hacia el techo y las rodillas dobladas a 90° sobre la cadera.',
      'Bajá lento un brazo hacia atrás y la pierna contraria hacia adelante, sin despegar la zona lumbar del piso.',
      'Volvé al centro y alterná.',
    ],
    tip: 'Si la espalda se arquea, achicá el recorrido: la lumbar siempre pegada al piso.',
  },
  // Swing con kettlebell
  72: {
    steps: [
      'Pies al ancho de los hombros, con la kettlebell en el piso delante de vos. Agarrala con las dos manos y echala hacia atrás entre las piernas.',
      'Empujá la cadera hacia adelante con fuerza hasta quedar erguido; la kettlebell sube sola hasta la altura del pecho.',
      'Dejá que vuelva y absorbé el movimiento llevando de nuevo la cadera atrás.',
    ],
    tip: 'Es un movimiento de cadera, no de brazos: los brazos solo guían.',
  },
  // Press de hombros en máquina
  73: {
    steps: [
      'Ajustá el asiento para que las manijas queden a la altura de los hombros y apoyá bien la espalda.',
      'Empujá hacia arriba hasta casi extender los brazos.',
      'Bajá controlando hasta la altura de los hombros.',
    ],
    tip: 'No bloquees los codos arriba: mantenés la tensión en el hombro.',
  },
  // Elevación de piernas acostado
  74: {
    steps: [
      'Acostado boca arriba, con las manos debajo de la cadera o a los costados y la zona lumbar pegada al piso.',
      'Subí las piernas juntas hasta formar 90° con el torso.',
      'Bajá despacio sin que los talones toquen el piso.',
    ],
    tip: 'Si la espalda se despega al bajar, doblá un poco las rodillas.',
  },
};

const GUIDES_BY_ID: ReadonlyMap<string, ExerciseGuide> = new Map(
  Object.entries(GUIDES).map(([n, guide]) => [id(Number(n)), guide]),
);

export function getExerciseGuide(exerciseId: UUID): ExerciseGuide | null {
  return GUIDES_BY_ID.get(exerciseId) ?? null;
}
