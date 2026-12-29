import { motion } from 'motion/react'
import { Button } from '../components/Button'
import { SimboloBienvenida } from '../components/Simbolo'
import { fadeUp, staggerContainer } from '../lib/motion'
import styles from './Splash.module.css'

/** Bienvenida: el símbolo se arma y encaja, el lema y las tres entradas a la app. Siempre en noche. */
export function Splash() {
  return (
    <div className={styles.splash} data-theme="dark">
      <div className={styles.hero}>
        <SimboloBienvenida className={styles.simbolo} />
      </div>

      <motion.div className={styles.bottom} variants={staggerContainer(0.08, 0.8)} initial="hidden" animate="show">
        <motion.h1 className={styles.title} variants={fadeUp}>
          Todo cuadra.
        </motion.h1>
        <motion.p className={styles.subtitle} variants={fadeUp}>
          Ordena el dinero de tu negocio y aprende con tus propios números: Zenity concilia, te avisa y te explica.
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
