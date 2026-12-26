import { motion } from 'motion/react'
import { Button } from '../components/Button'
import { Simbolo } from '../components/Simbolo'
import { fadeUp, staggerContainer } from '../lib/motion'
import styles from './Splash.module.css'

/** Bienvenida: el símbolo encaja, el lema y las tres entradas a la app. Siempre en noche. */
export function Splash() {
  return (
    <div className={styles.splash} data-theme="dark">
      <div className={styles.hero}>
        <Simbolo size={224} animateIn title="Zenity" className={styles.simbolo} />
      </div>

      <motion.div className={styles.bottom} variants={staggerContainer(0.08, 0.5)} initial="hidden" animate="show">
        <motion.h1 className={styles.title} variants={fadeUp}>
          Todo cuadra.
        </motion.h1>
        <motion.p className={styles.subtitle} variants={fadeUp}>
          Ordena la plata de tu negocio y aprende con tus propios números: Zenity concilia, te avisa y te explica.
        </motion.p>
        <motion.div variants={fadeUp}>
          <Button size="lg" fullWidth to="/login?modo=registro">
            Regístrate ahora
          </Button>
        </motion.div>
        <motion.div variants={fadeUp}>
          <Button size="lg" fullWidth variant="outlined" to="/login">
            Conectarse
          </Button>
        </motion.div>
        <motion.div variants={fadeUp}>
          <Button size="lg" fullWidth variant="text" icon="play_circle" to="/bienvenida">
            Ver la demo
          </Button>
        </motion.div>
      </motion.div>
    </div>
  )
}
