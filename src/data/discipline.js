// Fouls and cards. `agg` is how rough a player is (1 = average): it scales both the chance that his
// challenge is a foul and the chance that the foul earns a card.
export const AGGRESSION = {
  df1: 1.2, df2: 0.8, df3: 0.6, df4: 1.4,
  mf1: 0.9, mf2: 1.3, mf3: 0.8, mf4: 0.7, mf5: 0.6,
  fw1: 1.2, fw2: 1.1, fw3: 1.4, fw4: 0.8, fw5: 1.1,
  df5: 0.9, df6: 0.7, df7: 1.4, df8: 1.2, df9: 0.9, df10: 1.4, df11: 1.1, df12: 0.6, df13: 1.0, df14: 1.2, df15: 0.6,
  mf6: 1.3, mf7: 1.0, mf8: 0.8, mf9: 0.8, mf10: 1.1, mf11: 1.2, mf12: 0.8, mf13: 1.2, mf14: 1.0, mf15: 0.6, mf16: 0.7,
  fw6: 0.8, fw7: 0.7, fw8: 1.3, fw9: 1.0, fw10: 0.9, fw11: 0.8, fw12: 0.8, fw13: 0.7, fw14: 1.4, fw15: 1.1, fw16: 0.7,
  df16: 1.0, mf17: 0.8, fw17: 1.2, fw18: 0.8, fw19: 1.0,
};

export const FOUL = {
  beaten: 0.35,  // chance of a foul when the challenger lost the duel (a late tackle)
  clean: 0.12,   // ... and when he won it
  yellow: 0.3,   // chance that a foul is booked
  red: 0.04,     // chance of a straight red card
  slide: { foul: 1.25, card: 1.3 }, // Slide Tackle is riskier
};
