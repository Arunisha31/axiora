#!/bin/bash
set -euo pipefail
exec > /var/log/axiora-bootstrap.log 2>&1

export DEBIAN_FRONTEND=noninteractive
echo "AXIORA server initialization started"
echo "-----------------------------------"
echo "Installinging required dependencies"
echo "apt-get Updating"
apt-get update

echo "Installing curl and verify"
apt-get install curl -y 
curl --version

echo "Installing unzip and verify"
apt-get install unzip -y
unzip -v

echo "Installing ca-certificates"
apt-get install ca-certificates -y

echo "Installing gnupg and verify"
apt-get install gnupg -y
gpg --version

echo "Installing jq and verify"
apt-get install jq -y
jq --version

echo "Git version Check"
apt-get install git -y
git --version

echo "Installing Container infrastructure"

echo "Installing Docker engine and verify"
apt-get install docker.io -y
docker --version

echo "Activate docker"
systemctl enable docker
systemctl start docker 
systemctl is-active docker
docker info

echo "AWS integration"

if command -v aws > /dev/null 2>&1; then
    echo "AWS cli is present"
else
    curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "awscliv2.zip"
    unzip awscliv2.zip
    ./aws/install
    aws --version
    rm -rf aws awscliv2.zip
fi


echo "Install SSM agent"
if ! snap list amazon-ssm-agent >/dev/null 2>&1; then
    snap install amazon-ssm-agent --classic
fi

echo "Start and enable SSM agent"
snap start --enable amazon-ssm-agent

echo "Verify service status"
systemctl is-active snap.amazon-ssm-agent.amazon-ssm-agent.service

echo "Verify Iam role conectivity"
aws sts get-caller-identity
