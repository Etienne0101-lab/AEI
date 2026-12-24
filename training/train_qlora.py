#!/usr/bin/env python3
"""AEI QLoRA specialization for Qwen2.5-Coder-3B-Instruct (non-commercial; Built with Qwen).

Runs on external GPU infrastructure only. Not run in the Muse VM (no GPU);
no fine-tune is claimed until this produces an adapter that beats the base
model on held-out AEI benchmarks.
"""
import argparse, json

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True, help="validated train.jsonl")
    ap.add_argument("--out", default="adapters/aei-v1")
    ap.add_argument("--base", default="Qwen/Qwen2.5-Coder-3B-Instruct")
    ap.add_argument("--epochs", type=float, default=2.0)
    args = ap.parse_args()

    rows = [json.loads(l) for l in open(args.data) if l.strip()]
    assert rows and all(r.get("validated") is True for r in rows), \
        "Dataset must pass validate-dataset.mjs first (validated=true on every row)"

    from unsloth import FastLanguageModel
    from trl import SFTTrainer
    from datasets import Dataset

    model, tokenizer = FastLanguageModel.from_pretrained(
        args.base, max_seq_length=4096, load_in_4bit=True)
    model = FastLanguageModel.get_peft_model(
        model, r=32, lora_alpha=32, lora_dropout=0.0,
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj",
                        "gate_proj", "up_proj", "down_proj"])
    def fmt(r):
        return {"text": f"<|im_start|>system\nYou are AEI, a senior software "
                        f"engineering intelligence. Domain: {r['domain']}.<|im_end|>\n"
                        f"<|im_start|>user\n{r['instruction']}<|im_end|>\n"
                        f"<|im_start|>assistant\n{r['response']}<|im_end|>"}
    trainer = SFTTrainer(model=model, tokenizer=tokenizer,
        train_dataset=Dataset.from_list([fmt(r) for r in rows]),
        dataset_text_field="text", max_seq_length=4096,
        args={"per_device_train_batch_size": 2, "gradient_accumulation_steps": 8,
              "num_train_epochs": args.epochs, "learning_rate": 1e-4,
              "output_dir": args.out, "logging_steps": 10})
    trainer.train()
    model.save_pretrained(args.out)
    print(f"Adapter saved to {args.out}. Next: merge, convert to GGUF, "
          f"quantize Q4_K_M, benchmark vs base before any adoption.")

if __name__ == "__main__":
    main()
